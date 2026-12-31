import { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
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
  const glowX = useSpring(rawX, { stiffness: 72, damping: 24, mass: 0.7 });
  const glowY = useSpring(rawY, { stiffness: 72, damping: 24, mass: 0.7 });
  const ringX = useSpring(rawX, { stiffness: 155, damping: 22, mass: 0.55 });
  const ringY = useSpring(rawY, { stiffness: 155, damping: 22, mass: 0.55 });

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

  const haloSize = hoverMode === 'interactive' ? 58 : hoverMode === 'card' ? 42 : 30;

  return (
    <div className="fixed inset-0 pointer-events-none z-[60] overflow-hidden no-print" aria-hidden="true">
      {/* Light airy lavender-gold ambient spotlight */}
      <motion.div
        style={{
          x: glowX,
          y: glowY,
          translateX: '-50%',
          translateY: '-50%',
          background: isDark
            ? 'radial-gradient(circle, rgba(233,213,255,0.085) 0%, rgba(196,181,253,0.045) 36%, rgba(245,199,107,0.018) 58%, transparent 74%)'
            : 'radial-gradient(circle, rgba(167,139,250,0.045) 0%, transparent 68%)',
        }}
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.24 }}
        className="fixed top-0 left-0 w-[260px] h-[260px] rounded-full blur-[16px] will-change-transform"
      />
      {/* Light lagging cursor ring — clearly follows pointer & expands smoothly over interactive controls */}
      <motion.div
        style={{
          x: ringX,
          y: ringY,
          translateX: '-50%',
          translateY: '-50%',
          background:
            hoverMode === 'interactive'
              ? isDark
                ? 'radial-gradient(circle, rgba(233,213,255,0.14) 0%, rgba(196,181,253,0.05) 55%, transparent 78%)'
                : 'radial-gradient(circle, rgba(167,139,250,0.10) 0%, transparent 76%)'
              : 'transparent',
          boxShadow:
            hoverMode === 'interactive'
              ? '0 0 22px -2px rgba(216,180,254,0.34), inset 0 0 10px rgba(245,199,107,0.14)'
              : '0 0 12px -2px rgba(216,180,254,0.20)',
        }}
        animate={{
          opacity: visible ? (hoverMode === 'interactive' ? 0.88 : hoverMode === 'card' ? 0.62 : 0.48) : 0,
          width: haloSize,
          height: haloSize,
          borderColor:
            hoverMode === 'interactive'
              ? isDark
                ? 'rgba(245,233,255,0.58)'
                : 'rgba(139,92,246,0.42)'
              : isDark
                ? 'rgba(221,214,254,0.38)'
                : 'rgba(139,92,246,0.26)',
        }}
        transition={{ duration: 0.24, ease: OV_EASE }}
        className="fixed top-0 left-0 rounded-full border-[1.25px] blur-[0.25px] will-change-transform"
      />
    </div>
  );
}

/**
 * Top luminous purple-to-gold scroll progress rail.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 28, restDelta: 0.001 });
  return (
    <div aria-hidden="true" className="fixed top-0 inset-x-0 h-[3px] z-[70] bg-white/[0.04] pointer-events-none">
      <motion.div
        style={{ scaleX, transformOrigin: '0% 50%' }}
        className="relative h-full w-full bg-gradient-to-r from-[#4F1BE2] via-[#A855F7] to-[#F5C76B] shadow-[0_0_18px_rgba(245,199,107,0.55),0_0_10px_rgba(168,85,247,0.7)]"
      />
    </div>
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
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.14, ease: OV_EASE }}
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
              initial: { y: '110%', opacity: 0, filter: 'blur(8px)' },
              animate: { y: '0%', opacity: 1, filter: 'blur(0px)' },
            }
          : {
              initial: { y: '110%', opacity: 0, filter: 'blur(8px)' },
              whileInView: { y: '0%', opacity: 1, filter: 'blur(0px)' },
              viewport: { once: true, amount: 0.08 },
            };
        return (
          <span key={`w_${i}`} className="inline-block overflow-hidden align-bottom pb-[0.06em]">
            <motion.span
              {...animProps}
              transition={{
                duration: 0.78,
                delay: delay + i * 0.055,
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
              initial: { y: '110%', opacity: 0, filter: 'blur(8px)' },
              animate: { y: '0%', opacity: 1, filter: 'blur(0px)' },
            }
          : {
              initial: { y: '110%', opacity: 0, filter: 'blur(8px)' },
              whileInView: { y: '0%', opacity: 1, filter: 'blur(0px)' },
              viewport: { once: true, amount: 0.08 },
            };
        return (
          <span key={`tw_${i}`} className="inline-block overflow-hidden align-bottom pb-[0.06em]">
            <motion.span
              {...animProps}
              transition={{
                duration: 0.82,
                delay: delay + idx * 0.055,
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
  duration = 1350,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.08 });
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
  glowColor = 'rgba(168, 85, 247, 0.08)',
  borderGlow = 'rgba(168, 85, 247, 0.32)',
  maxTilt = 3,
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

/**
 * Masked editorial line reveal with blur-to-sharp fade for cinematic hero headlines and chapter titles.
 */
export function CinematicLineReveal({
  children,
  delay = 0,
  immediate = false,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  immediate?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <span className={`block ${className}`}>{children}</span>;
  }

  const animProps = immediate
    ? {
        initial: { y: '115%', opacity: 0, filter: 'blur(12px)' },
        animate: { y: '0%', opacity: 1, filter: 'blur(0px)' },
      }
    : {
        initial: { y: '115%', opacity: 0, filter: 'blur(12px)' },
        whileInView: { y: '0%', opacity: 1, filter: 'blur(0px)' },
        viewport: { once: true, amount: 0.08 },
      };

  return (
    <span className={`block overflow-hidden pb-[0.08em] -mb-[0.08em] ${className}`}>
      <motion.span
        {...animProps}
        transition={{ duration: 0.9, delay, ease: OV_EASE }}
        className="block will-change-transform"
      >
        {children}
      </motion.span>
    </span>
  );
}

/**
 * Sophisticated clip-path curtain reveal with inner scale settle for images & media panels.
 */
export function ImageCurtainReveal({
  src,
  alt,
  className = '',
  imgClassName = '',
  delay = 0,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ clipPath: 'inset(12% 0% 0% 0% round 16px)', opacity: 0.2 }}
      whileInView={{ clipPath: 'inset(0% 0% 0% 0% round 16px)', opacity: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.92, delay, ease: OV_EASE }}
      className={`ov-image-frame relative overflow-hidden ${className}`}
    >
      <motion.img
        src={src}
        alt={alt}
        initial={{ scale: 1.09 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 1.15, delay, ease: OV_EASE }}
        className={`w-full h-full object-cover will-change-transform ${imgClassName}`}
      />
    </motion.div>
  );
}

/**
 * Carefully timed staggered grid container for dashboard KPIs, module cards, and listings.
 */
export function StaggerGrid({
  children,
  className = '',
  stagger = 0.055,
  delay = 0.04,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: stagger, delayChildren: delay },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.52, ease: OV_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

