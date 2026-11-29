import React from 'react';
import { C, FILES_CORE, FMAP } from '../../data/configConstants';

// Helper to filter files by mode and tags
function getFiles(mode, tags = {}) { 
  return FILES_CORE.filter(f => {
    if (!f.modes.includes(mode)) return false;
    if (['auth_ts', 'auth_client_ts', 'auth_handler_ts'].includes(f.key)) {
      const authOpts = tags?.auth || [];
      if (authOpts.includes('Better Auth') || authOpts.includes('Clerk Auth')) {
        return true;
      }
      if (authOpts.includes('No Auth') || authOpts.includes('API Key Only')) {
        return f.key === 'auth_handler_ts';
      }
      return false;
    }
    
    // Filter IDE-specific files based on targetIde tag selection
    const targetIde = tags?.targetIde || [];
    if (targetIde.length > 0 && !targetIde.includes('All IDEs')) {
      if (['cursor_mdc', 'cursorrules'].includes(f.key) && !targetIde.includes('Cursor')) return false;
      if (f.key === 'windsurf_rules' && !targetIde.includes('Windsurf')) return false;
      if (f.key === 'copilot_instructions' && !targetIde.includes('GitHub Copilot')) return false;
      if (f.key === 'gemini_md' && !targetIde.includes('Gemini / Jules')) return false;
      if (f.key === 'claude_md' && !targetIde.includes('Claude Code')) return false;
    }
    
    return true;
  });
}

// Convert flat files map to hierarchical tree structure
export const parseFileTree = (filesMap, mode, tags = {}) => {
  const files = getFiles(mode, tags);
  const filesList = Object.entries(filesMap).map(([key, content]) => {
    const fileObj = files.find(f => f.key === key) || { fn: key };
    return { key, filename: fileObj.fn, content };
  });

  const root = [];
  filesList.forEach(file => {
    const parts = file.filename.split('/');
    let currentLevel = root;

    parts.forEach((part, index) => {
      const isLast = index === parts.length - 1;
      const path = parts.slice(0, index + 1).join('/');
      
      let node = currentLevel.find(n => n.name === part);
      if (!node) {
        node = {
          name: part,
          path,
          type: isLast ? 'file' : 'directory',
          key: isLast ? file.key : null,
          children: isLast ? null : []
        };
        currentLevel.push(node);
      }
      currentLevel = node.children || [];
    });
  });

  const sortTree = (nodes) => {
    if (!nodes) return;
    nodes.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'directory' ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
    nodes.forEach(n => sortTree(n.children));
  };
  
  sortTree(root);
  return root;
};

export function FileTreeItem({ node, activeFile, expandedDirs, onToggleDir, onSelectFile, onMentionFile, validation }) {
  const isDir = node.type === 'directory';
  const isExpanded = expandedDirs.has(node.path);
  const isSelected = activeFile === node.key;
  const fileObj = FMAP[node.key] || { color: C.onSurfVar };

  if (isDir) {
    return (
      <div style={{ fontFamily: C.mono, fontSize: 11, marginBottom: 2 }}>
        <button
          onClick={() => onToggleDir(node.path)}
          style={{
            width: '100%',
            padding: '4px 6px',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            textAlign: 'left',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            color: C.onSurf,
            borderRadius: 4,
            transition: 'background 0.12s'
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = C.surfHigh}
          onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
        >
          <span style={{ fontSize: 9, color: C.outline, width: 8, display: 'inline-block' }}>
            {isExpanded ? '▼' : '▶'}
          </span>
          <span style={{ fontSize: 12 }}>📁</span>
          <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{node.name}</span>
        </button>
        {isExpanded && node.children && (
          <div style={{ paddingLeft: 10, borderLeft: `1px solid ${C.outlineVar}55`, marginLeft: 10, marginTop: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {node.children.map(child => (
              <FileTreeItem
                key={child.path}
                node={child}
                activeFile={activeFile}
                expandedDirs={expandedDirs}
                onToggleDir={onToggleDir}
                onSelectFile={onSelectFile}
                onMentionFile={onMentionFile}
                validation={validation}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        position: 'relative',
      }}
      className="file-tree-file-row"
    >
      <button
        type="button"
        onClick={() => onSelectFile(node.key)}
        style={{
          flex: 1,
          padding: '6px 8px 6px 14px',
          background: isSelected ? `${fileObj.color}1A` : 'transparent',
          border: 'none',
          borderLeft: `3px solid ${isSelected ? fileObj.color : 'transparent'}`,
          cursor: 'pointer',
          textAlign: 'left',
          transition: 'all 0.12s',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          color: isSelected ? fileObj.color : C.onSurf,
          fontFamily: C.mono,
          fontSize: 10.5,
          borderRadius: '0 4px 4px 0',
        }}
        onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = C.surfHigh; }}
        onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
      >
        <span style={{ fontSize: 12 }}>📄</span>
        <span style={{ fontWeight: isSelected ? 700 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
          {node.name}
        </span>
        {validation && validation[node.key] && (
          <span style={{
            width: 5,
            height: 5,
            borderRadius: '50%',
            background: validation[node.key].status === 'pass' ? '#34A853'
              : validation[node.key].status === 'warn' ? '#FBBC05'
              : '#EA4335',
            flexShrink: 0,
            marginRight: 2,
          }} />
        )}
      </button>
      {onMentionFile && (
        <button
          type="button"
          title={`Mention @${node.name} in chat`}
          onClick={(e) => {
            e.stopPropagation();
            onMentionFile(node.key, fileObj.fn || node.name);
          }}
          className="file-tree-mention-btn"
          style={{
            flexShrink: 0,
            width: 22,
            height: 22,
            marginRight: 4,
            border: `1px solid ${C.outlineVar}`,
            borderRadius: 4,
            background: C.white,
            color: C.orange,
            fontSize: 10,
            fontWeight: 700,
            cursor: 'pointer',
            opacity: 0.85,
          }}
        >
          @
        </button>
      )}
    </div>
  );
}

export default function FileTree({
  virtualTree,
  activeFile,
  expandedDirs,
  onToggleDir,
  onSelectFile,
  onMentionFile,
  validation,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {virtualTree.map(node => (
        <FileTreeItem
          key={node.path}
          node={node}
          activeFile={activeFile}
          expandedDirs={expandedDirs}
          onToggleDir={onToggleDir}
          onSelectFile={onSelectFile}
          onMentionFile={onMentionFile}
          validation={validation}
        />
      ))}
    </div>
  );
}
