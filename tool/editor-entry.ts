/**
 * examples/ のページが使うコードエディタの入口。CodeMirror 6 を包み、関数 1 つだけを公開する。
 * `pnpm build:editor` がこのファイルを examples/vendor/editor.js に束ねる（tool/build-editor.ts）。
 *
 * エディタは文字を表示して編集させるだけで、コードの実行はしない。
 * 色はここに持たせない。色分けは `tok-*` のクラス名を付けるだけで、色は examples/style.css に書く。
 */
import { minimalSetup } from 'codemirror';
import { indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { classHighlighter } from '@lezer/highlight';

export interface EditorEvents {
  /** 中身が変わるたびに呼ばれる（`set` による変更でも呼ばれる）。 */
  change(): void;
  /** エディタの中で ⌘/Ctrl+Enter が押されたときに呼ばれる。 */
  run(): void;
}

export interface Editor {
  /** いまの中身。 */
  get(): string;
  /** 中身を丸ごと置き換える。 */
  set(doc: string): void;
}

// 大きさ・余白・枠だけ。色は CSS 変数（examples/style.css）から取る。
const theme = EditorView.theme({
  '&': { fontSize: '12.5px', backgroundColor: 'var(--code-bg)', borderRadius: '6px', border: '1px solid transparent' },
  '&.cm-focused': { outline: 'none', borderColor: 'var(--accent)' },
  '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', lineHeight: '1.5' },
  '.cm-content': { padding: '8px 0', caretColor: 'var(--accent)' },
  '.cm-line': { padding: '0 10px' },
  '&.cm-focused .cm-matchingBracket': { backgroundColor: 'var(--bracket-bg)' },
});

/**
 * `parent` の中にエディタを作る。`doc` は文字としてだけ扱われ、HTML として解釈されない。
 */
export function createEditor(parent: HTMLElement, doc: string, on: EditorEvents): Editor {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        // 既定のキー操作は ⌘/Ctrl+Enter を「空行を入れる」に割り当てているので、それより先に受ける。
        Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => (on.run(), true) }])),
        minimalSetup, // undo・基本のキー操作・選択の描画
        javascript(),
        syntaxHighlighting(classHighlighter),
        bracketMatching(),
        indentOnInput(),
        indentUnit.of('  '),
        EditorState.tabSize.of(2),
        keymap.of([indentWithTab]), // Tab は字下げ。Esc → Tab でエディタの外へ出られる
        theme,
        EditorView.contentAttributes.of({ 'aria-label': 'サンプルコード（編集できます）' }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) on.change();
        }),
      ],
    }),
  });
  return {
    get: () => view.state.doc.toString(),
    set: (next) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: next } }),
  };
}
