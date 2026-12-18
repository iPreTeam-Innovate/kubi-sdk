/**
 * 検査の入口。`pnpm -r check` から呼ばれる（packages/js を cwd として実行される）。
 *
 * 順に回し、最初に落ちたところで非 0 で終わる。パイプに通さず exit code で判定する。
 *
 *   1. 型検査        tsc --noEmit
 *   2. テスト        vitest run
 *   3. 層の分離      engine / protocol / kubi.ts / types.ts が DOM・Web Bluetooth に触れていない
 *   4. JSDoc         公開面（src/kubi.ts）の public メンバーに説明がある
 *   5. examples の安全  examples/ のページ（利用者が書き換えたコードを実行する）の守りが外れていない
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const cwd = process.cwd();

function step(name: string, fn: () => boolean): void {
  process.stdout.write(`\n== ${name}\n`);
  const ok = fn();
  if (!ok) {
    process.stdout.write(`\n!! ${name} failed\n`);
    process.exit(1);
  }
}

function run(cmd: string, args: string[]): boolean {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  return r.status === 0;
}

/** DOM / 経路に触れてよいのは transport だけ。 */
function checkIsolation(): boolean {
  const roots = ['src/engine', 'src/protocol', 'src/status', 'src/kubi.ts', 'src/types.ts', 'src/index.ts'];
  // 経路の API そのもの。型名 `BluetoothAvailability` や transport の import 名は公開面の語なので対象にしない。
  const forbidden = [/\bnavigator\b/, /\bwindow\b/, /\bdocument\b/, /\bBluetoothDevice\b/, /\bBluetoothRemoteGATT\w*/, /requestDevice/, /getPrimaryService/];
  const files: string[] = [];
  const walk = (p: string): void => {
    let st;
    try {
      st = statSync(p);
    } catch {
      return;
    }
    if (st.isDirectory()) {
      for (const e of readdirSync(p)) walk(join(p, e));
    } else if (p.endsWith('.ts')) {
      files.push(p);
    }
  };
  for (const r of roots) walk(join(cwd, r));
  let ok = true;
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    for (const re of forbidden) {
      const m = re.exec(text);
      if (m) {
        process.stdout.write(`  ${relative(cwd, f)}: "${m[0]}" は transport 以外で使えない\n`);
        ok = false;
      }
    }
  }
  if (ok) process.stdout.write(`  ${files.length} files ok\n`);
  return ok;
}

/** 公開面の public メンバーは JSDoc を持つ（エディタの hover が API 仕様）。 */
function checkJsDoc(): boolean {
  const text = readFileSync(join(cwd, 'src/kubi.ts'), 'utf8');
  // class Kubi の中だけを見る（ファイル先頭のヘルパ関数の本体は対象外）
  const start = text.indexOf('export class Kubi {');
  const end = text.indexOf('\n}\n', start);
  const lines = text.slice(start, end).split('\n');
  const member = /^  (?:static |get |async )*[a-zA-Z_]\w*\s*[(<:]/;
  let ok = true;
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!member.test(line) || line.trim().startsWith('private') || line.trim().startsWith('constructor')) continue;
    // 直前の非空行が `*/` か、オーバーロードの続き（同名の宣言）なら可
    let j = i - 1;
    while (j >= 0 && lines[j]!.trim() === '') j--;
    const prev = lines[j]?.trim() ?? '';
    const name = /^\s*(?:static |get |async )*([a-zA-Z_]\w*)/.exec(line)?.[1];
    const prevName = /^\s*(?:static |get |async )*([a-zA-Z_]\w*)/.exec(prev)?.[1];
    if (prev.endsWith('*/') || (name !== undefined && prevName === name)) {
      count++;
      continue;
    }
    process.stdout.write(`  src/kubi.ts: JSDoc が無い: ${line.trim()}\n`);
    ok = false;
  }
  if (ok) process.stdout.write(`  ${count} members documented\n`);
  return ok;
}

/**
 * examples/ のページは、利用者がエディタで書き換えたコードを実行する。
 * 守りは 3 つ: 画面へは文字としてだけ書く・コードの入口はエディタだけ・CSP で外への通信と eval を止める。
 * そのどれかを外す書き方が入ったら落とす。束ねたエディタ（vendor/）は見ない。
 */
function checkExamples(): boolean {
  const dir = join(cwd, '../../examples');
  const files = readdirSync(dir).filter((f) => f.endsWith('.js') || f.endsWith('.html'));
  let ok = true;
  const fail = (file: string, message: string): void => {
    process.stdout.write(`  examples/${file}: ${message}\n`);
    ok = false;
  };

  // 1. HTML として書き出す API と、文字列を評価する API
  const everywhere = [/\binnerHTML\b/, /\bouterHTML\b/, /\binsertAdjacentHTML\b/, /\bdocument\.write\b/, /\bsrcdoc\b/, /\beval\s*\(/, /\bnew Function\b/];
  // 2. コードが入る別の道（ページを組み立てる run.js だけ）
  const inRunner = [/\blocation\.(?:search|hash|href)\b/, /\blocalStorage\b/, /\bsessionStorage\b/, /\bpostMessage\b/, /\bBroadcastChannel\b/];
  for (const f of files) {
    const text = readFileSync(join(dir, f), 'utf8');
    for (const re of f === 'run.js' ? [...everywhere, ...inRunner] : everywhere) {
      const m = re.exec(text);
      if (m) fail(f, `"${m[0]}" は使えない（examples の守りを外す）`);
    }
  }

  // 3. CSP と importmap
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html)?.[1];
  const importmap = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (csp === undefined) {
    fail('index.html', 'CSP の <meta> が無い');
  } else {
    const directives = new Map<string, string[]>();
    for (const part of csp.split(';')) {
      const [name, ...values] = part.trim().split(/\s+/);
      if (name) directives.set(name, values);
    }
    const expectSelfOnly = (name: string, allowed: string[]): void => {
      const values = directives.get(name);
      if (values === undefined) return fail('index.html', `CSP に ${name} が無い`);
      for (const v of values) if (!allowed.includes(v) && !v.startsWith("'sha256-")) fail('index.html', `CSP の ${name} に ${v} がある`);
    };
    if (directives.get('default-src')?.join(' ') !== "'none'") fail('index.html', "CSP の default-src は 'none'");
    expectSelfOnly('script-src', ["'self'", 'blob:']);
    expectSelfOnly('connect-src', ["'self'"]);
    expectSelfOnly('img-src', ["'self'", 'data:']);
    if (importmap === undefined) {
      fail('index.html', 'importmap が無い');
    } else {
      const hash = `'sha256-${createHash('sha256').update(importmap, 'utf8').digest('base64')}'`;
      if (!(directives.get('script-src') ?? []).includes(hash)) fail('index.html', `importmap のハッシュが CSP と合わない。script-src に ${hash} を書く`);
    }
  }
  if (ok) process.stdout.write(`  ${files.length} files ok\n`);
  return ok;
}

step('typecheck', () => run('pnpm', ['exec', 'tsc', '--noEmit']));
step('test', () => run('pnpm', ['exec', 'vitest', 'run']));
step('isolation', checkIsolation);
step('jsdoc', checkJsDoc);
step('examples', checkExamples);

process.stdout.write('\nall checks passed\n');
