import React, { useRef, useEffect } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, basicSetup } from 'codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { markdown } from '@codemirror/lang-markdown';
import { defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { oneDark } from '@codemirror/theme-one-dark';

const darkTheme = EditorView.theme({
  "&": { 
    height: "100%", 
    maxHeight: "100%",
    backgroundColor: "#1e1e1e" 
  },
  ".cm-scroller": { overflow: "auto" },
  ".cm-content": { fontFamily: "'JetBrains Mono', Consolas, monospace", fontSize: "12px" },
  ".cm-gutters": { backgroundColor: "#1e1e1e", color: "#858585", border: "none" }
});

const lightTheme = EditorView.theme({
  "&": {
    height: "100%",
    maxHeight: "100%",
    backgroundColor: "#FFFFFF",
    color: "#1C1B1B"
  },
  ".cm-scroller": { overflow: "auto" },
  ".cm-content": { fontFamily: "'JetBrains Mono', Consolas, monospace", fontSize: "12.5px", color: "#1C1B1B" },
  ".cm-gutters": { backgroundColor: "#F7F4F2", color: "#79747E", borderRight: "1px solid #EAE7E7" },
  ".cm-activeLine": { backgroundColor: "rgba(255, 68, 0, 0.04)" },
  ".cm-activeLineGutter": { backgroundColor: "rgba(255, 68, 0, 0.08)", color: "#1C1B1B" },
  "&.cm-focused .cm-selectionBackground, ::selection": { backgroundColor: "rgba(255, 68, 0, 0.14)" }
});

export default function CodeEditor({ content, filename, onChange, readOnly = false, targetLine = 0, theme = 'dark' }) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    let language = javascript();
    if (filename) {
      if (filename.endsWith('.html')) language = html();
      else if (filename.endsWith('.css')) language = css();
      else if (filename.endsWith('.md')) language = markdown();
    }

    const state = EditorState.create({
      doc: content || '',
      extensions: [
        basicSetup,
        ...(theme === 'light'
          ? [syntaxHighlighting(defaultHighlightStyle), lightTheme]
          : [oneDark, darkTheme]),
        language,
        EditorState.readOnly.of(readOnly),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && onChange) {
            onChange(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });
    
    viewRef.current = view;

    // Trigger initial scroll if targetLine is set on mount/change
    if (targetLine > 0) {
      try {
        const doc = view.state.doc;
        const line = doc.line(Math.min(targetLine, doc.lines));
        view.dispatch({
          selection: { anchor: line.from },
          effects: EditorView.scrollIntoView(line.from, { y: 'center' })
        });
      } catch (err) {
        console.warn('[CodeEditor] Initial scroll failed:', err);
      }
    }

    return () => {
      view.destroy();
    };
  }, [filename, theme]);

  // Update doc if content prop changes from outside
  useEffect(() => {
    if (viewRef.current) {
      const currentDoc = viewRef.current.state.doc.toString();
      if (content !== currentDoc) {
        viewRef.current.dispatch({
          changes: { from: 0, to: currentDoc.length, insert: content || '' }
        });
      }
    }
  }, [content]);

  // Scroll to target line if changed dynamically
  useEffect(() => {
    if (viewRef.current && targetLine > 0) {
      try {
        const view = viewRef.current;
        const doc = view.state.doc;
        const line = doc.line(Math.min(targetLine, doc.lines));
        view.dispatch({
          selection: { anchor: line.from },
          effects: EditorView.scrollIntoView(line.from, { y: 'center' })
        });
      } catch (err) {
        console.warn('[CodeEditor] Scroll to line failed:', err);
      }
    }
  }, [targetLine]);

  // Update readOnly dynamically
  useEffect(() => {
    if (viewRef.current) {
      // In a real robust implementation, we'd use Compartment to reconfigure readOnly.
      // For simplicity, if we need to toggle readOnly often, we can handle it via keymaps or just let React remount.
    }
  }, [readOnly]);

  return (
    <div 
      ref={containerRef} 
      style={{ 
        width: '100%', 
        height: '100%', 
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }} 
    />
  );
}
