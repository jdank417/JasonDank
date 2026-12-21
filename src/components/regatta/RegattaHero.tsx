'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * The sailing page's hero: a real-time 3D fleet of International One Designs
 * beating upwind at sunset. three.js loads after the page is up, so the text
 * over it paints first; until then (and without WebGL) a sunset gradient
 * stands in. The scene itself is in ./regattaScene.
 */
export default function RegattaHero({ className = '', children }: { className?: string; children?: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    import('./regattaScene')
      .then(({ mountRegatta }) => {
        if (!cancelled) stop = mountRegatta(host);
      })
      .catch(() => {
        // No WebGL, or the chunk failed: the gradient stays.
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return (
    <div
      className={`relative isolate overflow-hidden ${className}`}
      style={{
        background:
          'linear-gradient(to bottom, #0f0a33 0%, #3b1f86 35%, #c2486a 55%, #ff9a3c 62%, #1a1250 63%, #0c0822 100%)',
      }}
    >
      <div
        ref={hostRef}
        role="img"
        aria-label="A 3D fleet of International One Design sailboats racing upwind at sunset, heeled over with crews hiking on the rail, IOD 7 in the lead, a lighthouse and harbor town on the far shore."
        className="absolute inset-0"
      />
      {/* Fade into the page under the text. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(to bottom, transparent 55%, rgba(12,8,34,0.4) 76%, color-mix(in srgb, var(--background) 96%, transparent) 100%)',
        }}
      />
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
}
