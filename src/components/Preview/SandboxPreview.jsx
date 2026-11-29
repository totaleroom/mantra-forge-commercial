import React, { useEffect, useMemo } from 'react';
import { C, FMAP } from '../../data/configConstants';
import { getScaffoldFilePath } from '../../lib/scaffoldEngine';
import { SandpackProvider, SandpackPreview } from "@codesandbox/sandpack-react";

const MARKDOWN_CSS = `
.markdown-body {
  font-family: 'Inter', sans-serif;
  color: #1c1b1b;
  font-size: 13px;
  line-height: 1.6;
}
.markdown-body h1, .markdown-body h2, .markdown-body h3, .markdown-body h4 {
  font-family: 'Hanken Grotesk', sans-serif;
  color: #1A1A1A;
  font-weight: 700;
  margin-top: 20px;
  margin-bottom: 10px;
}
.markdown-body h1 {
  font-size: 18px;
  border-bottom: 1px solid rgba(196, 199, 199, 0.4);
  padding-bottom: 6px;
}
.markdown-body h2 {
  font-size: 15px;
  border-bottom: 1px solid rgba(196, 199, 199, 0.3);
  padding-bottom: 4px;
}
.markdown-body h3 {
  font-size: 13px;
}
.markdown-body p {
  margin-top: 0;
  margin-bottom: 10px;
}
.markdown-body ul, .markdown-body ol {
  padding-left: 20px;
  margin-top: 0;
  margin-bottom: 10px;
}
.markdown-body li {
  margin-bottom: 3px;
}
.markdown-body code {
  font-family: 'JetBrains Mono', monospace;
  background: #f6f3f2;
  padding: 2px 5px;
  border-radius: 4px;
  font-size: 10.5px;
  color: #FF4400;
}
.markdown-body pre {
  background: #f6f3f2;
  border: 1px solid rgba(196, 199, 199, 0.3);
  border-radius: 8px;
  padding: 12px;
  overflow-x: auto;
  margin-bottom: 14px;
}
.markdown-body pre code {
  background: none;
  padding: 0;
  border-radius: 0;
  color: #1c1b1b;
  font-size: 11px;
}
.markdown-body table {
  border-collapse: collapse;
  width: 100%;
  margin-bottom: 14px;
  font-size: 11.5px;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0,0,0,0.02);
}
.markdown-body th, .markdown-body td {
  border: 1px solid rgba(196, 199, 199, 0.3);
  padding: 8px 10px;
  text-align: left;
}
.markdown-body th {
  background: #eae7e7;
  color: #1A1A1A;
  font-weight: 600;
}
.markdown-body tr:nth-child(even) {
  background: rgba(0, 0, 0, 0.015);
}
.markdown-body blockquote {
  border-left: 3px solid #FF4400;
  padding-left: 10px;
  color: #747878;
  margin: 0 0 10px 0;
}
`;

// Standard Markdown parsing helper
function getHtmlContent(text) {
  if (!window.marked) {
    return `<div style="font-family:sans-serif;padding:20px;color:${C.outline}">Loading Markdown parser...</div>`;
  }
  let html = window.marked.parse(text);
  
  // Replace mermaid code blocks with dynamic div tags
  html = html.replace(/<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g, (_, code) => {
    const decodedCode = code
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
    return `<div class="mermaid" style="background:${C.surfLow};padding:12px;border-radius:6px;margin:12px 0;display:flex;justify-content:center">${decodedCode}</div>`;
  });
  return html;
}

export default function SandboxPreview({ 
  activeFileObj, 
  content, 
  branchFiles = {},
  packMeta = {},
  previewWidth, 
  isResizing, 
  onClose,
  isMaximized = false,
  onToggleMaximize
}) {
  // Dynamically compile/re-initialize mermaid if visible
  useEffect(() => {
    if (activeFileObj?.fn?.endsWith('.md') && window.mermaid) {
      try {
        window.mermaid.contentLoaded();
      } catch (err) {
        console.warn('[Mermaid Preview Update Failed]', err);
      }
    }
  }, [content, activeFileObj]);

  const filename = activeFileObj?.fn || '';
  
  // Determine if this is a React/Web app by checking files
  const isAppBuilder = Object.keys(branchFiles).some((k) =>
    ['package_json', 'src_app', 'app_page', 'index_html'].includes(k),
  );
  
  const sandpackFiles = useMemo(() => {
    if (!isAppBuilder) return null;
    const files = {};
    for (const [key, val] of Object.entries(branchFiles)) {
      const path = getScaffoldFilePath(key, packMeta, packMeta?.tags || {}) || FMAP[key]?.fn || key;
      const sandpackPath = path.startsWith('/') ? path : `/${path}`;
      files[sandpackPath] = val;
    }
    return files;
  }, [branchFiles, isAppBuilder, packMeta]);

  return (
    <div style={{
      width: previewWidth,
      background: C.white,
      borderLeft: `1px solid ${C.outlineVar}`,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      flexShrink: 0,
      position: 'relative',
      height: '100%'
    }}>
      {/* Top Header */}
      <div 
        onDoubleClick={onToggleMaximize}
        style={{
          padding: '7px 16px',
          borderBottom: `1px solid ${C.outlineVar}`,
          background: C.surfLow,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
          userSelect: 'none',
          cursor: 'pointer'
        }}
        title="Double-click to maximize / restore preview panel"
      >
        <span style={{fontFamily: C.mono, fontSize: 10, fontWeight: 700, color: C.navy}}>
          LIVE SANDBOXED PREVIEW {isMaximized && <span style={{color: C.orange, fontSize: 9, marginLeft: 4}}>(MAXIMIZED)</span>}
        </span>
        <button 
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            color: C.outline,
            cursor: 'pointer',
            fontSize: 18,
            lineHeight: 1
          }}
        >
          ×
        </button>
      </div>

      {/* Render Area */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        background: C.white,
        pointerEvents: isResizing ? 'none' : 'auto'
      }}>
        {isAppBuilder && sandpackFiles ? (
          <SandpackProvider 
            template="vite-react" 
            theme="light"
            files={sandpackFiles}
            options={{
              classes: {
                "sp-wrapper": "custom-wrapper",
                "sp-layout": "custom-layout"
              }
            }}
            customSetup={{
              dependencies: {
                "framer-motion": "latest",
                "lucide-react": "latest",
                "clsx": "latest",
                "tailwind-merge": "latest"
              }
            }}
          >
            <SandpackPreview 
              showOpenInCodeSandbox={false}
              showRefreshButton={true}
              style={{ height: '100%' }}
            />
          </SandpackProvider>
        ) : filename.endsWith('.html') ? (
          <iframe 
            srcDoc={content}
            sandbox="allow-scripts allow-same-origin"
            title="Visual Sandbox Frame"
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              background: '#fff'
            }}
          />
        ) : filename.endsWith('.md') ? (
          <>
            <style>{MARKDOWN_CSS}</style>
            <div 
              className="markdown-body" 
              dangerouslySetInnerHTML={{ __html: getHtmlContent(content) }} 
              style={{
                padding: '24px',
                fontFamily: C.body,
                color: C.onSurf,
                fontSize: 13,
                lineHeight: 1.6
              }}
            />
          </>
        ) : (
          <div style={{
            padding: 24,
            fontFamily: C.mono,
            fontSize: 11,
            color: C.outline,
            textAlign: 'center',
            marginTop: 100
          }}>
            No preview available for this file type.<br/>
            Select an HTML mockup or Markdown document to preview.<br/><br/>
            (Or generate a full React App using the AI Chatbot!)
          </div>
        )}
      </div>
    </div>
  );
}
