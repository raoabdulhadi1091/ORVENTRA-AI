import { useEffect, useRef, useState, type ReactNode } from 'react';

interface ViewportMountProps {
  children: ReactNode;
  /** Height classes matching the mounted child to avoid layout shift */
  className?: string;
  /** Distance from viewport at which to mount/unmount heavy content (e.g. WebGL canvases) */
  rootMargin?: string;
  /** Optional subtle placeholder shown when off-screen */
  fallback?: ReactNode;
}

/**
 * Mounts heavy children (such as Three.js WebGL canvases) only when near the viewport,
 * and unmounts them when scrolled far away to stay well within browser WebGL context limits.
 */
export function ViewportMount({
  children,
  className = '',
  rootMargin = '320px 0px',
  fallback = null,
}: ViewportMountProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [inRange, setInRange] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setInRange(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        setInRange(Boolean(entries[0]?.isIntersecting));
      },
      { rootMargin, threshold: 0 },
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={hostRef} className={`relative w-full ${className}`}>
      {inRange ? children : fallback}
    </div>
  );
}
