import { useEffect, useState } from 'react';

/**
 * @typedef {'phone' | 'tablet' | 'desktop' | 'widescreen'} LayoutProfile
 */

/**
 * @typedef {Object} LayoutState
 * @property {LayoutProfile} profile
 * @property {boolean} isTouch
 * @property {boolean} isStacked - vertical forge panels (touch / narrow)
 * @property {boolean} useBottomNav
 * @property {boolean} isPortrait
 * @property {number} width
 * @property {number} height
 */

/**
 * Adaptive layout: phone, tablet, desktop, widescreen — plus touch/coarse pointer.
 * Touch tablets in landscape (>1024px) still get stacked layout + bottom nav.
 */
export function useLayoutProfile() {
  const [layout, setLayout] = useState(() => readLayoutProfile());

  useEffect(() => {
    const onResize = () => setLayout(readLayoutProfile());
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return layout;
}

/** @returns {LayoutState} */
function readLayoutProfile() {
  if (typeof window === 'undefined') {
    return {
      profile: 'desktop',
      isTouch: false,
      isStacked: false,
      useBottomNav: false,
      isPortrait: false,
      width: 1280,
      height: 800,
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const isPortrait = height > width;
  const isTouch = detectTouch();
  const isAndroid = /Android/i.test(navigator.userAgent);

  let profile = 'desktop';

  if (width <= 640 || (isTouch && width <= 768 && isPortrait)) {
    profile = 'phone';
  } else if (
    width <= 1024
    || (isPortrait && width <= 1280)
    || (isTouch && width <= 1366)
    || (isAndroid && width <= 1400)
  ) {
    profile = 'tablet';
  } else if (width >= 1920 && !isTouch) {
    profile = 'widescreen';
  }

  const isStacked =
    profile === 'phone'
    || profile === 'tablet'
    || (isTouch && width < 1400);

  const useBottomNav = isStacked;

  return {
    profile,
    isTouch,
    isStacked,
    useBottomNav,
    isPortrait,
    width,
    height,
  };
}

function detectTouch() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(pointer: coarse)').matches) return true;
  if (window.matchMedia('(hover: none)').matches) return true;
  return navigator.maxTouchPoints > 0;
}

/** @deprecated Use useLayoutProfile().isStacked */
export function useIsCompactLayout() {
  const { isStacked } = useLayoutProfile();
  return isStacked;
}

/** True when the primary pointer is coarse (touch). */
export function useIsTouchDevice() {
  const { isTouch } = useLayoutProfile();
  return isTouch;
}
