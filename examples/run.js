// サンプルコードを並べて、その場で書き換えて実行するページ。
// サンプルは 1 メソッド 1 ファイル。どれも `export default async function (kubi) { … }` の形で、接続済みの `kubi` を受け取る。
//
// ⚠️ このページは利用者が書き換えたコードを実行する。守ること（`pnpm -r check` が見ている）:
//   - エディタに入れる文字列は、同じフォルダの `<名前>.js` を fetch したものだけ。URL や保存領域からコードを受け取らない。
//   - 実行するのは「実行」を押したとき（とエディタの中の ⌘/Ctrl+Enter）だけ。入力の途中で読み込まない。
//   - 画面へは textContent でだけ書く。
import { Kubi } from 'kubi-sdk';
import { createEditor } from './vendor/editor.js';

/** 並べる順。ファイル名は `<名前>.js`。API リファレンスの節と同じ区分。 */
const EXAMPLES = [
  ['Kubi', ['forBrowser', 'constructor']],
  ['Connection', ['capabilities', 'connectionState', 'device', 'bluetoothAvailability', 'connect', 'disconnect', 'dispose', 'onConnectionChange', 'onBluetoothAvailabilityChange']],
  ['Servo (basic API)', ['writePanGoal', 'writeTiltGoal', 'writePanSpeed', 'writeTiltSpeed', 'readPan', 'readTilt']],
  ['Speed', ['speed']],
  ['Status and device info', ['readBatteryVoltage', 'batteryStatus', 'onBatteryStatusChange', 'onServoFault', 'buttonPressed', 'onButtonChange', 'readDeviceInfo']],
  ['Diagnostics', ['onDiagnostic']],
];

const $ = (id) => document.getElementById(id);
const kubi = Kubi.forBrowser();
window.kubi = kubi; // DevTools から触れるように

// --- 上の帯: 接続（ほとんどのサンプルは接続済みの kubi を使う）---
kubi.onConnectionChange((c) => {
  $('conn').textContent = c.state + (c.state === 'disconnected' ? ` (${c.cause})` : '');
  $('device').textContent = kubi.device ? (kubi.device.name ?? '(名前なし)') : '';
});
// ⚠️ connect() はクリックのハンドラ内で、他の await より先に呼ぶ。
$('connect').onclick = () => kubi.connect();
$('disconnect').onclick = () => kubi.disconnect();

/** `console.log` の引数を、サンプルのコメントと同じ見た目にする。 */
function format(value) {
  if (typeof value === 'string') return JSON.stringify(value);
  if (value instanceof Uint8Array) return `Uint8Array [${Array.from(value).join(', ')}]`;
  if (value instanceof Date) return value.toISOString();
  if (value !== null && typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value); // 循環参照や BigInt を含むオブジェクト
    }
  }
  return String(value);
}

/** 失敗を 1 行にする。書き換えたコードは Error でない値（`throw null` など）も投げられる。 */
function describe(e) {
  if (e instanceof Error) return `${e.name}${e.code ? ` (${e.code})` : ''}: ${e.message}`;
  return `Error 以外の値が throw されました: ${format(e)}`;
}

/**
 * 書き換えたコードを ES モジュールとして読み込み、`export default` の関数を返す。
 * 文字列はそのまま 1 つのモジュールとして渡す（書き換えない）。`'kubi-sdk'` は index.html の importmap が解決する。
 */
async function load(code) {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  let module;
  try {
    module = await import(url); // 構文エラーはここで拒否される
  } finally {
    URL.revokeObjectURL(url);
  }
  if (typeof module.default !== 'function') {
    throw new TypeError('`export default` が関数ではありません。`export default async function (kubi) { … }` の形で書いてください');
  }
  return module.default;
}

// サンプルは 1 つずつ実行する（`console.log` の行き先を、実行中のサンプルの出力欄にするため）。
const sections = [];
let running = false;
function setRunning(value) {
  running = value;
  for (const s of sections) s.refresh();
}

async function runSection(s) {
  if (running) return;
  setRunning(true);
  const out = s.out;
  out.textContent = '';
  out.classList.remove('err');
  const original = console.log;
  console.log = (...values) => {
    original(...values);
    out.textContent += values.map(format).join(' ') + '\n';
  };
  try {
    const code = s.editor.get();
    // ⚠️ 書き換えていなければ、先に読み込んだモジュールを await なしで呼ぶ（connect() をクリックの中で呼ぶため）。
    const example = code === s.source ? s.example : await load(code);
    await example(kubi);
    if (out.textContent === '') out.textContent = '（出力なし）';
  } catch (e) {
    out.textContent += `✗ ${describe(e)}`;
    out.classList.add('err');
  } finally {
    console.log = original;
    setRunning(false);
  }
}

// 先に全部読み込んでおく（connect のサンプルを、クリックの中ですぐ呼べるように）。
const loaded = new Map();
await Promise.all(
  EXAMPLES.flatMap(([, names]) => names).map(async (name) => {
    const [source, module] = await Promise.all([fetch(`./${name}.js`).then((r) => r.text()), import(`./${name}.js`)]);
    loaded.set(name, { source: source.trimEnd(), example: module.default });
  }),
);

const list = $('list');
list.textContent = '';
for (const [group, names] of EXAMPLES) {
  const h2 = document.createElement('h2');
  h2.textContent = group;
  list.append(h2);
  for (const name of names) {
    const { source, example } = loaded.get(name);
    const section = document.createElement('section');
    section.id = name;

    // 見出し: 1 行目がメソッドの名前。書き換えても見出しは変えない。
    const h3 = document.createElement('h3');
    const title = document.createElement('span');
    title.textContent = source.split('\n')[0].replace(/^\/\/ /, '');
    const side = document.createElement('span');
    side.className = 'side';
    const edited = document.createElement('span');
    edited.className = 'edited';
    edited.textContent = '編集済み';
    edited.hidden = true;
    const file = document.createElement('a');
    file.href = `./${name}.js`;
    file.textContent = `${name}.js`;
    side.append(edited, file);
    h3.append(title, side);

    const holder = document.createElement('div');
    const run = document.createElement('div');
    run.className = 'run';
    const button = document.createElement('button');
    button.textContent = '実行';
    const reset = document.createElement('button');
    reset.textContent = '元に戻す';
    const out = document.createElement('pre');
    run.append(button, reset, out);
    section.append(h3, holder, run);
    list.append(section);

    const s = { source, example, out, editor: null, refresh: () => {} };
    s.refresh = () => {
      const changed = s.editor !== null && s.editor.get() !== source;
      edited.hidden = !changed;
      button.disabled = running;
      reset.disabled = running || !changed;
    };
    sections.push(s);
    s.editor = createEditor(holder, source, { change: s.refresh, run: () => runSection(s) });
    s.refresh();
    button.onclick = () => runSection(s);
    reset.onclick = () => {
      s.editor.set(source);
      out.textContent = '';
      out.classList.remove('err');
    };
  }
}
