import type { EditorView } from '@codemirror/view';
import { useEffect, useRef } from 'react';

interface CodeEditorProps {
  value: string;
  filePath: string;
  onChange: (nextValue: string) => void;
}

/**
 * Client-only lazy CodeMirror 6 wrapper so TanStack Start SSR never crashes on DOM refs.
 */
export function CodeEditor({ value, filePath, onChange }: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container || typeof window === 'undefined') return;

    let cancelled = false;
    let activeView: EditorView | null = null;

    void (async () => {
      const [
        { EditorState },
        { EditorView, keymap, lineNumbers },
        { defaultKeymap, history, historyKeymap },
        { oneDark },
        { markdown },
        { javascript },
        { html },
        { css },
      ] = await Promise.all([
        import('@codemirror/state'),
        import('@codemirror/view'),
        import('@codemirror/commands'),
        import('@codemirror/theme-one-dark'),
        import('@codemirror/lang-markdown'),
        import('@codemirror/lang-javascript'),
        import('@codemirror/lang-html'),
        import('@codemirror/lang-css'),
      ]);

      if (cancelled || !hostRef.current) return;

      const langExt =
        filePath.endsWith('.md') || filePath.endsWith('.mdc')
          ? markdown()
          : filePath.endsWith('.html')
            ? html()
            : filePath.endsWith('.css')
              ? css()
              : javascript({ typescript: true, jsx: filePath.endsWith('.tsx') });

      const startState = EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          langExt,
          oneDark,
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onChangeRef.current(update.state.doc.toString());
            }
          }),
          EditorView.theme({
            '&': { height: '100%', fontSize: '12px' },
            '.cm-scroller': {
              fontFamily: "'JetBrains Mono', ui-monospace, monospace",
              overflow: 'auto',
            },
          }),
        ],
      });

      container.innerHTML = '';
      activeView = new EditorView({ state: startState, parent: container });
      viewRef.current = activeView;
    })();

    return () => {
      cancelled = true;
      activeView?.destroy();
      viewRef.current = null;
    };
  }, [filePath]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return (
    <div
      ref={hostRef}
      className="h-[480px] w-full overflow-hidden rounded-xl border border-[#1c1b1b]/20 bg-[#282c34]"
    >
      <pre className="h-full overflow-auto p-4 font-mono text-xs text-stone-200">{value}</pre>
    </div>
  );
}
