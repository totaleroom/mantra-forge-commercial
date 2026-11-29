import React, { useState } from 'react';
import { C } from '../../data/configConstants';
import { SUPERADMIN_EMAILS } from '../../data/settingsConstants';

function isLockedSuperadmin(email) {
  return SUPERADMIN_EMAILS.includes((email || '').toLowerCase());
}

export function AdminUsersView({ users, loading, onUpdate, onDelete }) {
  const [search, setSearch] = useState('');

  const filtered = users.filter(u => u.email.toLowerCase().includes(search.toLowerCase()) || (u.name || '').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="admin-users-view" style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h4 style={{ margin: 0, color: C.navy, fontFamily: C.head, fontSize: 18 }}>Users Directory</h4>
        <input 
          type="text" 
          placeholder="Search by email or name..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="admin-users-search"
          style={{ padding: '6px 12px', borderRadius: 8, border: `1px solid ${C.outlineVar}`, fontSize: 12, width: 250 }}
        />
      </div>

      <div className="admin-users-table-wrap" style={{ background: C.surfLow, border: `1px solid ${C.outlineVar}33`, borderRadius: 12, overflow: 'hidden', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {loading ? (
          <div style={{ padding: 16, textAlign: 'center', color: C.outline, fontSize: 12 }}>Loading users...</div>
        ) : (
          <div style={{ overflowY: 'auto', flex: 1 }}>
            <table className="admin-users-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, textAlign: 'left' }}>
              <thead style={{ background: C.surfHover, position: 'sticky', top: 0, zIndex: 10 }}>
                <tr>
                  <th style={{ padding: '8px 12px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600 }}>Email</th>
                  <th style={{ padding: '8px 12px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600 }}>Role</th>
                  <th style={{ padding: '8px 12px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600 }}>Tier</th>
                  <th style={{ padding: '8px 12px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600 }}>Joined</th>
                  <th style={{ padding: '8px 12px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(u => {
                  const locked = isLockedSuperadmin(u.email);
                  const displayRole = locked ? 'admin' : u.role;
                  const displayTier = locked ? 'team' : u.subscriptionTier;

                  return (
                  <tr key={u.id} className="admin-users-row" style={{ borderBottom: `1px solid ${C.outlineVar}22` }}>
                    <td style={{ padding: '6px 12px', color: C.navy, fontWeight: 500 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span>{u.email}</span>
                        {locked && (
                          <span className="admin-superadmin-badge" title="Whitelisted superadmin — role and tier are fixed">
                            Superadmin
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '6px 12px' }}>
                      <select 
                        value={displayRole} 
                        disabled={locked}
                        onChange={(e) => onUpdate(u.id, e.target.value, displayTier)}
                        style={{ padding: '3px 6px', borderRadius: 4, border: `1px solid ${C.outlineVar}`, opacity: locked ? 0.85 : 1 }}
                        title={locked ? 'Whitelisted superadmin' : undefined}
                      >
                        <option value="member">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td style={{ padding: '6px 12px' }}>
                      <select 
                        value={displayTier} 
                        disabled={locked}
                        onChange={(e) => onUpdate(u.id, displayRole, e.target.value)}
                        style={{ padding: '3px 6px', borderRadius: 4, border: `1px solid ${C.outlineVar}`, opacity: locked ? 0.85 : 1 }}
                        title={locked ? 'Whitelisted superadmin' : undefined}
                      >
                        <option value="free">Free</option>
                        <option value="pro">Pro</option>
                        <option value="team">Team</option>
                      </select>
                    </td>
                    <td style={{ padding: '6px 12px', color: C.onSurfVar }}>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td style={{ padding: '6px 12px', textAlign: 'right' }}>
                      <button 
                        onClick={() => onDelete(u.id)}
                        disabled={locked}
                        style={{ background: 'transparent', border: 'none', color: locked ? C.outline : C.red, cursor: locked ? 'not-allowed' : 'pointer', fontSize: 16, opacity: locked ? 0.4 : 1 }}
                        title={locked ? 'Whitelisted superadmin cannot be deleted' : 'Delete User'}
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                );})}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ padding: 20, textAlign: 'center', color: C.outline }}>No users found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminWorkspacesView({ workspaces, loading, onDelete }) {
  const [search, setSearch] = useState('');
  
  const filtered = workspaces.filter(w => w.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h4 style={{ margin: 0, color: C.navy, fontFamily: C.head, fontSize: 18 }}>Workspace Radar</h4>
        <input 
          type="text" 
          placeholder="Search workspace..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ padding: '6px 12px', borderRadius: 8, border: `1px solid ${C.outlineVar}`, fontSize: 12, width: 250 }}
        />
      </div>

      <div style={{ background: C.surfLow, border: `1px solid ${C.outlineVar}33`, borderRadius: 12, overflow: 'hidden', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {loading ? (
          <div style={{ padding: 20, textAlign: 'center', color: C.outline, fontSize: 12 }}>Loading workspaces...</div>
        ) : (
          <div style={{ overflowY: 'auto', flex: 1 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, textAlign: 'left' }}>
              <thead style={{ background: C.surfHover, position: 'sticky', top: 0, zIndex: 10 }}>
                <tr>
                  <th style={{ padding: '10px 16px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600 }}>Name</th>
                  <th style={{ padding: '10px 16px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600 }}>Tier</th>
                  <th style={{ padding: '10px 16px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600 }}>Members</th>
                  <th style={{ padding: '10px 16px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600 }}>Packs Gen</th>
                  <th style={{ padding: '10px 16px', borderBottom: `1px solid ${C.outlineVar}33`, color: C.outline, fontWeight: 600, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(w => (
                  <tr key={w.id} style={{ borderBottom: `1px solid ${C.outlineVar}22` }}>
                    <td style={{ padding: '10px 16px', color: C.navy, fontWeight: 500 }}>{w.name}</td>
                    <td style={{ padding: '10px 16px' }}>{w.subscriptionTier.toUpperCase()}</td>
                    <td style={{ padding: '10px 16px' }}>{w._count?.members || 1}</td>
                    <td style={{ padding: '10px 16px' }}>{w._count?.packs || 0}</td>
                    <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                      <button 
                        onClick={() => onDelete(w.id)}
                        style={{ background: 'transparent', border: 'none', color: C.red, cursor: 'pointer', fontSize: 16 }}
                        title="Delete Workspace"
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ padding: 20, textAlign: 'center', color: C.outline }}>No workspaces found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminWikiView({ logs }) {
  // Extract error logs or failed self-learning records to show as a Wiki
  const failures = logs.filter(l => !l.success);
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1, overflowY: 'auto' }}>
      <div>
        <h4 style={{ margin: 0, color: C.navy, fontFamily: C.head, fontSize: 18, marginBottom: 4 }}>Learning Center Wiki</h4>
        <p style={{ margin: 0, fontSize: 12, color: C.onSurfVar }}>Aggregate intelligence from AI generation failures and user edits.</p>
      </div>

      <div style={{ background: '#fef1e6', border: `1px solid #fedbc1`, borderRadius: 12, padding: 16 }}>
        <h5 style={{ margin: 0, fontSize: 14, color: '#c25b0f', marginBottom: 8 }}>Identified Failure Patterns</h5>
        <div style={{ fontSize: 12, color: '#9e4604' }}>
          {failures.length === 0 ? "No critical failures detected yet! AI responses are highly accurate." : `Detected ${failures.length} areas requiring prompt tuning.`}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {failures.map(l => (
          <div key={l.id} style={{ background: C.white, border: `1px solid ${C.outlineVar}44`, borderRadius: 8, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: C.red }}>{l.projectName} ({l.fileKey})</span>
              <span style={{ fontSize: 10, color: C.outline }}>{new Date(l.createdAt).toLocaleString()}</span>
            </div>
            <div style={{ fontSize: 11, color: C.onSurfVar, fontFamily: C.mono, background: C.surfLow, padding: 8, borderRadius: 6, marginBottom: 8 }}>
              {l.validationErrors || "No specific error captured"}
            </div>
            <div style={{ fontSize: 12, color: C.navy }}>
              <strong>User Edit Delta:</strong> {l.userEdits ? l.userEdits.slice(0, 150) + "..." : "No edits recorded"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
