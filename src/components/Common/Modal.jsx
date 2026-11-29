import React, { useEffect } from 'react';
import { C } from '../../data/configConstants';

/**
 * Unified touch-aware modal primitive — safe areas, 44px close target, fullscreen on mobile.
 */
export default function Modal({
  children,
  onClose,
  title,
  wide = false,
  fullscreenOnMobile = true,
  layer = 'overlay',
  footer,
}) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Dialog'}
      onClick={onClose}
      className={[
        'ui-overlay',
        layer === 'modal' ? 'is-modal-layer' : '',
      ].filter(Boolean).join(' ')}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={[
          'ui-dialog',
          wide ? 'is-wide' : '',
          fullscreenOnMobile ? 'is-fullscreen-mobile' : '',
        ].filter(Boolean).join(' ')}
        style={{ fontFamily: C.body }}
      >
        {(title || onClose) && (
          <div className="ui-dialog-header">
            {title ? (
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: C.navy, fontFamily: C.head }}>
                {title}
              </h3>
            ) : <span />}
            {onClose && (
              <button
                type="button"
                className="ui-dialog-close tap-target"
                onClick={onClose}
                aria-label="Close dialog"
              >
                ×
              </button>
            )}
          </div>
        )}
        <div className="ui-dialog-body">{children}</div>
        {footer && <div className="ui-dialog-footer">{footer}</div>}
      </div>
    </div>
  );
}
