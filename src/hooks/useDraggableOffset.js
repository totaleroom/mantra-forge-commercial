import { useCallback, useRef } from 'react';

/**
 * Drag a positioned element by a handle (pointer events, touch-safe).
 */
export function useDraggableOffset({ position, onPositionChange, boundsRef } = {}) {
  const pointerIdRef = useRef(null);
  const startRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });

  const clamp = useCallback((x, y, panelEl) => {
    const boundsEl = boundsRef?.current;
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

  const onHandlePointerDown = useCallback((e, handleClassName, panelRef) => {
    const handle = e.target.closest(`.${handleClassName}`);
    if (!handle || !panelRef?.current?.contains(handle)) return;
    if (e.button !== undefined && e.button !== 0) return;

    pointerIdRef.current = e.pointerId;
    startRef.current = {
      x: e.clientX,
      y: e.clientY,
      posX: position?.x ?? 0,
      posY: position?.y ?? 0,
    };
    handle.setPointerCapture?.(e.pointerId);
    e.currentTarget.style.touchAction = 'none';

    const onMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerIdRef.current) return;
      const dx = moveEvent.clientX - startRef.current.x;
      const dy = moveEvent.clientY - startRef.current.y;
      const next = clamp(
        startRef.current.posX + dx,
        startRef.current.posY + dy,
        panelRef.current,
      );
      onPositionChange?.(next);
    };

    const onUp = (upEvent) => {
      if (upEvent.pointerId !== pointerIdRef.current) return;
      pointerIdRef.current = null;
      e.currentTarget.style.touchAction = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [clamp, onPositionChange, position?.x, position?.y]);

  return { onHandlePointerDown };
}
