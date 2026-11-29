import { useCallback, useEffect, useRef } from 'react';

/**
 * Pointer-based column resize (touch + mouse). Mirrors HomeView panel resize pattern.
 */
export function usePointerResize({ onResize, onResizeStart, onResizeEnd, axis = 'x' } = {}) {
  const activeRef = useRef(null);

  useEffect(() => {
    return () => {
      const drag = activeRef.current;
      if (!drag) return;
      window.removeEventListener('pointermove', drag.onMove);
      window.removeEventListener('pointerup', drag.onUp);
      window.removeEventListener('pointercancel', drag.onUp);
      activeRef.current = null;
    };
  }, []);

  const startResize = useCallback((e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    const target = e.currentTarget;
    target.setPointerCapture?.(pointerId);

    onResizeStart?.();

    const onMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      onResize?.(axis === 'y' ? deltaY : deltaX, { deltaX, deltaY, startX, startY });
    };

    const onUp = (upEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      target.releasePointerCapture?.(pointerId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      activeRef.current = null;
      onResizeEnd?.();
    };

    activeRef.current = { onMove, onUp };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [axis, onResize, onResizeEnd, onResizeStart]);

  return { startResize };
}
