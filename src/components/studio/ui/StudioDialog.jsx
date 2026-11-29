import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * Accessible native <dialog> wrapper for Studio V2 modals.
 * Uses showModal(), closedby="any" with Safari outside-click fallback,
 * and Warm Light surface tokens.
 */
export default function StudioDialog({
  isOpen,
  onClose,
  title,
  subtitle = null,
  icon = null,
  badge = null,
  maxWidth = 'max-w-xl',
  children,
  footer = null,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      if (isOpen) {
        onClose?.();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [isOpen, onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e) => {
      if (dialog.open) pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (dialog.open && pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      className={`studio-dialog w-[calc(100%-2rem)] ${maxWidth} max-h-[min(90vh,860px)] open:flex open:flex-col p-0 rounded-2xl bg-surface-container-lowest border border-museum-gray text-on-background shadow-2xl overflow-hidden`}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-museum-gray bg-surface-container/60 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {icon && (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1
                id={titleId}
                className="font-display-xl text-base font-bold text-on-background tracking-tight m-0 truncate"
              >
                {title}
              </h1>
              {badge && (
                <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[11px] font-body-md font-medium border border-primary/20">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="font-body-md text-xs text-secondary mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Tutup dialog"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-secondary hover:text-on-background hover:bg-surface-container transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto product-scroll">{children}</div>

      {footer && (
        <div className="px-5 py-3.5 border-t border-museum-gray bg-surface-container/50 shrink-0">
          {footer}
        </div>
      )}
    </dialog>
  );
}
