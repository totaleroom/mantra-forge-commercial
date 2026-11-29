import React, { useCallback, useRef, useState } from 'react';

/**
 * Lightweight draggable panel — pointer events for touch + mouse.
 */
export default function FloatingPanel({
  position,
  onPositionChange,
  boundsRef,
  handleClassName = 'floating-header',
  className = '',
  children,
  style = {},
}) {
  const dragRef = useRef(null);
  const pointerIdRef = useRef(null);
  const startRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const clampPosition = useCallback((x, y) => {
    const boundsEl = boundsRef?.current;
    const panelEl = dragRef.current;
    if (!boundsEl || !panelEl) return { x, y };

    const bounds = boundsEl.getBoundingClientRect();
    const panel = panelEl.getBoundingClientRect();
    const maxX = Math.max(0, bounds.width - panel.width);
    const maxY = Math.max(0, bounds.height - panel.height);
    return {
      x: Math.max(0, Math.min(x, maxX)),
      y: Math.max(0, Math.min(y, maxY)),
    };
  }, [boundsRef]);

  const onPointerDown = useCallback((e) => {
    const handle = e.target.closest(`.${handleClassName}`);
    if (!handle || !dragRef.current?.contains(handle)) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('.ui-window-control')) return;

    pointerIdRef.current = e.pointerId;
    startRef.current = {
      x: e.clientX,
      y: e.clientY,
      posX: position?.x ?? 0,
      posY: position?.y ?? 0,
    };
    setIsDragging(true);
    handle.setPointerCapture?.(e.pointerId);
    e.preventDefault();

    const onMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerIdRef.current) return;
      moveEvent.preventDefault();
      const dx = moveEvent.clientX - startRef.current.x;
      const dy = moveEvent.clientY - startRef.current.y;
      const next = clampPosition(startRef.current.posX + dx, startRef.current.posY + dy);
      onPositionChange(next);
    };

    const onUp = (upEvent) => {
      if (upEvent.pointerId !== pointerIdRef.current) return;
      pointerIdRef.current = null;
      setIsDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [clampPosition, handleClassName, onPositionChange, position?.x, position?.y]);

  return (
    <div
      ref={dragRef}
      className={[
        'floating-panel-root',
        isDragging ? 'is-dragging' : '',
        className,
      ].filter(Boolean).join(' ')}
      onPointerDown={onPointerDown}
      style={{
        position: 'absolute',
        left: position?.x ?? 0,
        top: position?.y ?? 0,
        touchAction: isDragging ? 'none' : 'manipulation',
        ...style,
      }}
    >
      {children}
    </div>
  );
}
