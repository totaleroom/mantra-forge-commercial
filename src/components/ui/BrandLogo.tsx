import React from 'react';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="6" fill="#1c1b1b" />
        <path
          d="M6.5 20V8h3.4l4.1 6.4L18.1 8h3.4v12h-3.1v-7l-4.4 6.5L9.6 13v7H6.5Z"
          fill="#fcf9f8"
        />
        <rect x="20" y="6" width="3.5" height="3.5" rx="1" fill="#FF4400" />
      </svg>
      {!compact && (
        <span className="flex items-baseline gap-1.5">
          <span className="text-sm font-extrabold tracking-tight text-[#1c1b1b]">MANTRA</span>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#FF4400]">
            v3
          </span>
        </span>
      )}
    </span>
  );
}
