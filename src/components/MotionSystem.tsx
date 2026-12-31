import { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

/**
 * Shared motion curve tokens for the entire ORVENTRA AI experience.
 */
export const OV_EASE = [0.16, 1, 0.3, 1] as const;
export const OV_SPRING = { type: 'spring' as const, stiffness: 320, damping: 26, mass: 0.8 };
export const OV_SPRING_SOFT = { type: 'spring' as const, stiffness: 210, damping: 24, mass: 0.9 };

/**
 * Desktop-only ambient cursor spotlight & context-aware ring.
 * Never blocks pointer events, text selection, or keyboard focus.
 */
export function AmbientCursor({ isDark = true }: { isDark?: boolean }) {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hoverMode, setHoverMode] = useState<'default' | 'interactive' | 'card'>('default');

  const rawX = useMotionValue(-300);
  const rawY = useMotionValue(-300);
  const glowX = useSpring(rawX, { stiffness: 120, damping: 24, mass: 0.45 });
  const glowY = useSpring(rawY, { stiffness: 120, damping: 24, mass: 0.45 });
  const ringX = useSpring(rawX, { stiffness: 460, damping: 32, mass: 0.32 });
  const ringY = useSpring(rawY, { stiffness: 460, damping: 32, mass: 0.32 });

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return;
    setEnabled(true);

    const onMove = (e: PointerEvent) => {
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      setVisible(true);
      const target = e.target as HTMLElement | null;
      if (!target) {
        setHoverMode('default');
        return;
      }
      if (target.closest('button, a, [role="button"], input, select, textarea, [data-cursor="magnetic"]')) {
        setHoverMode('interactive');
      } else if (target.closest('[data-cursor="card"]')) {
        setHoverMode('card');
      } else {
        setHoverMode('default');
      }
    };

    const onLeave = () => setVisible(false);

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [rawX, rawY]);

  if (!enabled) return null;

  const ringSize = hoverMode === 'interactive' ? 40 : hoverMode === 'card' ? 30 : 20;

  return (
    <div className="fixed inset-0 pointer-events-none z-[60] overflow-hidden no-print" aria-hidden="true">
      {/* Soft radial cursor aura */}
      <motion.div
        style={{
          x: glowX,
          y: glowY,
          translateX: '-50%',
          translateY: '-50%',
          background: isDark
            ? 'radial-gradient(circle, rgba(56,189,248,0.12) 0%, rgba(139,92,246,0.06) 36%, transparent 68%)'
            : 'radial-gradient(circle, rgba(37,99,235,0.08) 0%, rgba(124,58,237,0.04) 38%, transparent 68%)',
        }}
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.25 }}
        className="fixed top-0 left-0 w-[340px] h-[340px] rounded-full will-change-transform"
      />
      {/* Precision context-aware halo ring */}
      <motion.div
        style={{
          x: ringX,
          y: ringY,
          translateX: '-50%',
          translateY: '-50%',
        }}
        animate={{
          opacity: visible ? (hoverMode === 'interactive' ? 0.9 : 0.45) : 0,
          width: ringSize,
          height: ringSize,
          borderColor:
            hoverMode === 'interactive'
              ? isDark
                ? 'rgba(56,189,248,0.85)'
                : 'rgba(37,99,235,0.75)'
              : isDark
                ? 'rgba(148,179,235,0.45)'
                : 'rgba(37,99,235,0.35)',
          backgroundColor:
            hoverMode === 'interactive'
              ? isDark
                ? 'rgba(56,189,248,0.10)'
                : 'rgba(37,99,235,0.06)'
              : 'rgba(0,0,0,0)',
        }}
        transition={{ duration: 0.18, ease: OV_EASE }}
        className="fixed top-0 left-0 rounded-full border will-change-transform"
      />
    </div>
  );
}

/**
 * Top luminous scroll progress rail.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 280, damping: 32, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="fixed top-0 inset-x-0 h-[2px] z-[70] bg-gradient-to-r from-[#22D3EE] via-[#3B82F6] to-[#8B5CF6] shadow-[0_0_12px_rgba(56,189,248,0.75)] pointer-events-none"
    />
  );
}

/**
 * Magnetic pointer-attracted wrapper for high-priority CTA buttons.
 */
export function MagneticButton({
  children,
  className = '',
  strength = 0.24,
}: {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 320, damping: 20, mass: 0.4 });
  const sy = useSpring(my, { stiffness: 320, damping: 20, mass: 0.4 });

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    mx.set(dx * strength);
    my.set(dy * strength);
  };

  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <motion.div
      ref={ref}
      data-cursor="magnetic"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ x: sx, y: sy }}
      className={`inline-flex ${className}`}
    >
      {children}
    </motion.div>
  );
}

/**
 * Word-by-word masked cinematic headline reveal.
 */
export function SplitTextReveal({
  text,
  gradientTail = '',
  className = '',
  delay = 0,
  immediate = false,
}: {
  text: string;
  gradientTail?: string;
  className?: string;
  delay?: number;
  immediate?: boolean;
}) {
  const words = text.split(' ');
  const tailWords = gradientTail ? gradientTail.split(' ') : [];

  return (
    <span className={className}>
      {words.map((word, i) => {
        const animProps = immediate
          ? {
              initial: { y: '105%', opacity: 0 },
              animate: { y: '0%', opacity: 1 },
            }
          : {
              initial: { y: '105%', opacity: 0 },
              whileInView: { y: '0%', opacity: 1 },
              viewport: { once: true, amount: 0.2 },
            };
        return (
          <span key={`w_${i}`} className="inline-block overflow-hidden align-bottom pb-[0.06em]">
            <motion.span
              {...animProps}
              transition={{
                duration: 0.62,
                delay: delay + i * 0.048,
                ease: OV_EASE,
              }}
              className="inline-block mr-[0.26em] will-change-transform"
            >
              {word}
            </motion.span>
          </span>
        );
      })}
      {tailWords.map((word, i) => {
        const idx = words.length + i;
        const animProps = immediate
          ? {
              initial: { y: '105%', opacity: 0 },
              animate: { y: '0%', opacity: 1 },
            }
          : {
              initial: { y: '105%', opacity: 0 },
              whileInView: { y: '0%', opacity: 1 },
              viewport: { once: true, amount: 0.2 },
            };
        return (
          <span key={`tw_${i}`} className="inline-block overflow-hidden align-bottom pb-[0.06em]">
            <motion.span
              {...animProps}
              transition={{
                duration: 0.66,
                delay: delay + idx * 0.05,
                ease: OV_EASE,
              }}
              className="inline-block mr-[0.26em] ov-gradient-text will-change-transform"
            >
              {word}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

/**
 * Scroll-linked vertical parallax offset wrapper.
 */
export function ParallaxLayer({
  children,
  offset = 32,
  className = '',
}: {
  children: React.ReactNode;
  offset?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  return (
    <motion.div ref={ref} style={{ y }} className={`will-change-transform ${className}`}>
      {children}
    </motion.div>
  );
}

/**
 * Smooth viewport-triggered count-up number for real KPI metrics.
 */
export function CountUpMetric({
  value,
  suffix = '',
  prefix = '',
  duration = 750,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const startVal = display;
    const diff = value - startVal;
    if (diff === 0) return;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(startVal + diff * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, inView, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

/**
 * Zero-re-render pointer-tracked spotlight card for dashboards, panels, and features.
 */
export function SpotlightCard({
  children,
  className = '',
  glowColor = 'rgba(56, 189, 248, 0.16)',
  borderGlow = 'rgba(56, 189, 248, 0.55)',
  maxTilt = 4,
}: {
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
  borderGlow?: string;
  maxTilt?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(false);

  const rxRaw = useMotionValue(0);
  const ryRaw = useMotionValue(0);
  const mxRaw = useMotionValue(50);
  const myRaw = useMotionValue(50);

  const rx = useSpring(rxRaw, { stiffness: 260, damping: 24, mass: 0.6 });
  const ry = useSpring(ryRaw, { stiffness: 260, damping: 24, mass: 0.6 });
  const mx = useSpring(mxRaw, { stiffness: 320, damping: 32 });
  const my = useSpring(myRaw, { stiffness: 320, damping: 32 });

  const spotBg = useTransform(
    [mx, my],
    ([x, y]) => `radial-gradient(320px circle at ${x}% ${y}%, ${glowColor}, transparent 62%)`
  );
  const edgeBg = useTransform(
    [mx, my],
    ([x, y]) => `radial-gradient(240px circle at ${x}% ${y}%, ${borderGlow}, transparent 65%)`
  );

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    mxRaw.set(px * 100);
    myRaw.set(py * 100);
    if (maxTilt > 0) {
      rxRaw.set((0.5 - py) * maxTilt * 2);
      ryRaw.set((px - 0.5) * maxTilt * 2);
    }
    setActive(true);
  };

  const onLeave = () => {
    rxRaw.set(0);
    ryRaw.set(0);
    setActive(false);
  };

  return (
    <motion.div
      ref={ref}
      data-cursor="card"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{
        rotateX: rx,
        rotateY: ry,
        transformPerspective: 1000,
      }}
      className={`relative will-change-transform ${className}`}
    >
      {/* Dynamic border spotlight */}
      <motion.div
        aria-hidden="true"
        style={{ background: edgeBg }}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 0.25 }}
        className="pointer-events-none absolute -inset-[1px] rounded-[inherit] p-[1px] [mask:linear-gradient(#fff_0_0)_content-box,linear-gradient(#fff_0_0)] [mask-composite:exclude] [-webkit-mask-composite:xor] z-10"
      />
      {/* Pointer-tracked surface sheen */}
      <motion.div
        aria-hidden="true"
        style={{ background: spotBg }}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 0.24 }}
        className="pointer-events-none absolute inset-0 rounded-[inherit] z-10"
      />
      {children}
    </motion.div>
  );
}
