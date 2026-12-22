'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * A live 3D racing scene (see ./scenes). three.js loads after the page is
 * up, so whatever sits over the scene paints first; until then, and without
 * WebGL, a sunset gradient stands in.
 */
export default function RaceScene({
  scene,
  label,
  className = '',
  children,
}: {
  scene: 'mat' | 'fj';
  /** Describes the scene for screen readers. */
  label: string;
  className?: string;
  children?: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let race: { stop(): void } | undefined;
    let cancelled = false;
    // Set it up only as it comes near the screen: each scene is a fair bit of work.
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        import('./scenes')
          .then(({ SCENES }) => {
            if (!cancelled) race = SCENES[scene](host);
          })
          .catch(() => {
            // No WebGL, or the chunk failed: the gradient stays.
          });
      },
      { rootMargin: '400px' },
    );
    near.observe(host);
    return () => {
      cancelled = true;
      near.disconnect();
      race?.stop();
    };
  }, [scene]);

  return (
    <div
      className={`dusk-panel relative isolate overflow-hidden ${className}`}
      style={{
        background:
          'linear-gradient(to bottom, #0f0a33 0%, #3b1f86 32%, #c2486a 52%, #ff9a3c 58%, #2a2a70 59%, #0c0822 100%)',
      }}
    >
      <div ref={hostRef} role="img" aria-label={label} className="absolute inset-0" />
      {/* Darker under the text. In the dark theme this runs on into the page. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 62% 48% at 22% 88%, rgba(12,8,34,0.72), transparent), linear-gradient(to bottom, transparent 58%, rgba(12,8,34,0.3) 80%, var(--background) 100%)',
        }}
      />
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
}
