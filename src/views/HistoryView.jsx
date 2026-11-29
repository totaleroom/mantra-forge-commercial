import React, { useState, useEffect, useCallback } from 'react';
import { C } from '../data/configConstants';
import { loadMergedHistory, deletePack, expPct, expiresIn, timeAgo } from '../lib/storage';
import Spin from '../components/Common/Spin';

function itemExpiresIn(item) {
  if (item.source === 'cloud' && item.expiresAt) {
    const left = item.expiresAt - Date.now();
    if (left <= 0) return 'expired';
    const m = Math.floor(left / 6e4);
    return m > 59 ? `${Math.floor(m / 60)}h${m % 60}m` : `${m}m`;
  }
  return expiresIn(item.t);
}

function itemExpPct(item) {
  if (item.source === 'cloud' && item.expiresAt) {
    const ttl = item.expiresAt - item.t;
    if (ttl <= 0) return 0;
    return Math.max(0, Math.min(100, ((item.expiresAt - Date.now()) / ttl) * 100));
  }
  return expPct(item.t);
}

export default function HistoryView({ onOpen, onBack }) {
  const [items, setItems] = useState(null);

  const refresh = useCallback(async () => {
    const merged = await loadMergedHistory();
    setItems(merged);
  }, []);

  useEffect(() => {
    refresh();
    const iv = setInterval(refresh, 30000);
    return () => clearInterval(iv);
  }, [refresh]);

  const del = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Delete this pack?')) return;
    await deletePack(id);
    setItems((p) => p.filter((x) => x.id !== id));
  };

  return (
    <div className="history-view-root" style={{ fontFamily: C.body, background: C.bg, minHeight: '100%' }}>
      <div style={{ maxWidth: 700, margin: '0 auto', padding: '32px 20px 80px' }}>
        <button
          type="button"
          onClick={onBack}
          className="tap-target"
          style={{
            marginBottom: 20,
            padding: '10px 18px',
            border: `1px solid ${C.outlineVar}`,
            borderRadius: 8,
            background: C.white,
            cursor: 'pointer',
            fontSize: 13,
            fontFamily: C.body,
            fontWeight: 600,
          }}
        >
          ← Back
        </button>
        <div style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, marginBottom: 4 }}>Generated Packs</div>
        <div style={{ fontSize: 12, color: C.onSurfVar, marginBottom: 24 }}>
          Local packs expire after 3 days. Cloud history (Team) syncs to your workspace.
        </div>
        
        {items === null && (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <Spin size={24} />
          </div>
        )}
        
        {items?.length === 0 && (
          <div style={{ background: C.white, border: `1px solid ${C.outlineVar}`, borderRadius: 10, padding: '44px 24px', textAlign: 'center' }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>📭</div>
            <div style={{ color: C.onSurfVar, fontSize: 14, fontWeight: 500 }}>No packs yet</div>
          </div>
        )}
        
        {items && items.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {items.map(item => {
              const pct = itemExpPct(item);
              const color = pct > 50 ? C.green : pct > 20 ? C.amber : C.red;
              return (
                <div 
                  key={item.id} 
                  onClick={() => onOpen(item.id)} 
                  style={{
                    background: C.white,
                    border: `1px solid ${C.outlineVar}`,
                    borderRadius: 8,
                    padding: '14px 16px',
                    cursor: 'pointer',
                    transition: 'all .14s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    flexWrap: 'wrap'
                  }} 
                  className='hv-lift'
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                      <span style={{ fontFamily: C.head, fontSize: 14, fontWeight: 700, color: C.navy }}>{item.name}</span>
                      <span style={{ fontFamily: C.mono, fontSize: 8, padding: '1px 6px', border: `1px solid ${color}`, borderRadius: 4, color: color }}>
                        {itemExpiresIn(item)} left
                      </span>
                      {item.source === 'cloud' && (
                        <span style={{ fontFamily: C.mono, fontSize: 8, padding: '1px 6px', border: `1px solid ${C.outlineVar}`, borderRadius: 4, color: C.onSurfVar }}>
                          CLOUD
                        </span>
                      )}
                      {item.mode && (
                        <span style={{ fontFamily: C.mono, fontSize: 8, padding: '1px 6px', border: `1px solid ${C.outlineVar}`, borderRadius: 4, color: C.outline }}>
                          {item.mode.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: C.onSurfVar, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 6 }}>
                      {item.line}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ height: 2, background: C.surfHigh, borderRadius: 1, overflow: 'hidden', width: 85 }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 1, transition: 'width 1s' }} />
                      </div>
                      <span style={{ fontFamily: C.mono, fontSize: 9, color: C.outline }}>{timeAgo(item.t)}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexShrink: 0 }}>
                    <span style={{ fontFamily: C.mono, fontSize: 10, color: C.orange, fontWeight: 700 }}>OPEN →</span>
                    <button 
                      onClick={e => del(item.id, e)} 
                      style={{
                        padding: '3px 8px',
                        border: `1px solid ${C.red}44`,
                        borderRadius: 4,
                        background: 'transparent',
                        color: C.red,
                        fontSize: 10,
                        cursor: 'pointer'
                      }}
                    >
                      DEL
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
