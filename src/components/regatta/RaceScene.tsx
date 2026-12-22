'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useTheme } from '@/components/ThemeToggle';

/**
 * A live 3D racing scene (see ./scenes). three.js loads after the page is
 * up, so whatever sits over the scene paints first; until then, and without
 * WebGL, a painted sky stands in. Daylight in the light theme, sunset in the dark.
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
  const day = useTheme() === 'light';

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
            if (!cancelled) race = SCENES[scene](host, day);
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
  }, [scene, day]);

  return (
    <div className={`race-scene relative isolate overflow-hidden ${className}`}>
      <div ref={hostRef} role="img" aria-label={label} className="absolute inset-0" />
      {/* Fades into the page under the text. */}
      <div aria-hidden className="race-scene-fade pointer-events-none absolute inset-0" />
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
}
