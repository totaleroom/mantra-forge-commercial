import React, { useState } from 'react';
import {
  LayoutGrid,
  Navigation,
  Zap,
  Terminal,
  ShieldCheck,
  Sparkles,
  Check,
  Plus
} from 'lucide-react';
import { REFERENCE_SHELF_ITEMS } from '../../data/studioV2Constants';

const iconMap = {
  'layout-grid': LayoutGrid,
  'navigation': Navigation,
  'zap': Zap,
  'terminal': Terminal,
  'shield-check': ShieldCheck,
};

export default function ReferenceShelf({ onSelectChip }) {
  const [copiedId, setCopiedId] = useState(null);

  const handleChipClick = (item) => {
    try {
      window.__MantraAudio?.playSound?.('click');
    } catch {}
    if (onSelectChip) {
      onSelectChip(item.token);
    }
    setCopiedId(item.id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === item.id ? null : prev));
    }, 1500);
  };

  return (
    <div className="w-full bg-surface-container-lowest border-b border-museum-gray px-4 py-2.5">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          <span className="text-xs font-body-md font-semibold text-on-background">
            Patterns
          </span>
        </div>
      </div>

      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 overflow-x-auto pb-1 product-scroll">
        {REFERENCE_SHELF_ITEMS.map((item) => {
          const IconComp = iconMap[item.icon] || Sparkles;
          const isJustAdded = copiedId === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleChipClick(item)}
              title={item.description}
              className={`group shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-body-md font-medium transition-colors cursor-pointer ${
                isJustAdded
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-museum-gray bg-surface-container-lowest hover:border-primary/50 hover:bg-surface-container text-on-background hover:text-primary'
              }`}
            >
              <IconComp
                className={`w-3.5 h-3.5 shrink-0 ${
                  isJustAdded ? 'text-emerald-700' : 'text-secondary group-hover:text-primary'
                }`}
              />
              <span className="whitespace-nowrap">{item.title}</span>
              {isJustAdded ? (
                <Check className="w-3 h-3 text-emerald-700 shrink-0" />
              ) : (
                <Plus className="w-3 h-3 text-secondary/50 group-hover:text-primary shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
