import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

const VARIANT_META = {
  success: {
    icon: CheckCircle2,
    border: 'border-l-4 border-l-emerald-600 border-museum-gray',
    iconColor: 'text-emerald-700',
  },
  error: {
    icon: AlertCircle,
    border: 'border-l-4 border-l-rose-600 border-museum-gray',
    iconColor: 'text-rose-700',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-l-4 border-l-amber-600 border-museum-gray',
    iconColor: 'text-amber-700',
  },
  info: {
    icon: Info,
    border: 'border-l-4 border-l-primary border-museum-gray',
    iconColor: 'text-primary',
  },
};

export default function StudioToast({ toasts = [], onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const meta = VARIANT_META[toast.type] || VARIANT_META.info;
        const Icon = meta.icon;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl bg-surface-container-lowest border shadow-lg px-3.5 py-3 text-on-background ${meta.border}`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${meta.iconColor}`} />
            <p className="font-body-md text-xs leading-relaxed flex-1 text-on-background">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => onDismiss?.(toast.id)}
              aria-label="Tutup notifikasi"
              className="p-1 -m-1 rounded-lg text-secondary hover:text-on-background hover:bg-surface-container transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
