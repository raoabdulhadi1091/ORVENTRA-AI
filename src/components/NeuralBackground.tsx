import { useEffect, useRef } from 'react';

/**
 * Deep-space violet cosmic atmosphere with faint architectural lines,
 * subtle starlight grid texture, and pointer-responsive depth drift.
 * Zero cyan/teal, lightweight GPU transforms, respects reduced motion.
 */
export function NeuralBackground({
  enabled = true,
  isDark = true,
  intensity = 'full',
  showGrid = true,
  showBeams = true,
}: {
  enabled?: boolean;
  isDark?: boolean;
  intensity?: 'full' | 'subtle';
  showGrid?: boolean;
  showBeams?: boolean;
}) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Pointer-responsive subtle parallax for architectural lines
  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    const el = layerRef.current;
    if (!el) return;

    let raf = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let active = true;

    const tick = () => {
      if (!active) return;
      currentX += (targetX - currentX) * 0.04;
      currentY += (targetY - currentY) * 0.04;
      el.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
      if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };

    const onMove = (e: PointerEvent) => {
      targetX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -16;
      targetY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -12;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
    };
  }, [enabled]);

  // Lightweight blurred floating violet/lavender starlight particles
  useEffect(() => {
    if (!enabled || !isDark) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const isMobile = window.innerWidth < 768;
    const count = intensity === 'full' ? (isMobile ? 22 : 52) : isMobile ? 12 : 26;
    const palette = [
      'rgba(245, 199, 107,',
      'rgba(221, 214, 254,',
      'rgba(230, 200, 138,',
      'rgba(192, 132, 252,',
      'rgba(168, 85, 247,',
      'rgba(139, 92, 246,',
    ];

    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1.4 + Math.random() * 2.4,
      vx: (Math.random() - 0.5) * 0.42,
      vy: -0.28 - Math.random() * 0.52,
      baseAlpha: 0.24 + Math.random() * 0.34,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.022,
      color: palette[i % palette.length],
    }));

    let raf = 0;
    let running = !document.hidden;

    const draw = () => {
      if (!running) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.phase += p.speed;

        if (p.y < -10) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;

        const alpha = p.baseAlpha * (0.55 + 0.45 * Math.sin(p.phase));
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.4);
        grad.addColorStop(0, `${p.color} ${alpha.toFixed(3)})`);
        grad.addColorStop(1, `${p.color} 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      running = !document.hidden;
      if (running) {
        if (!raf) raf = requestAnimationFrame(draw);
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    if (running) raf = requestAnimationFrame(draw);

    return () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, isDark, intensity]);

  if (!enabled) return null;

  const isFull = intensity === 'full';
  const strokeMain = isDark ? 'rgba(255, 255, 255, 0.042)' : 'rgba(79, 27, 226, 0.05)';
  const strokeViolet = isDark ? 'rgba(168, 85, 247, 0.25)' : 'rgba(124, 58, 237, 0.08)';
  const strokeSoft = isDark ? 'rgba(230, 200, 138, 0.17)' : 'rgba(79, 27, 226, 0.05)';

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
      {/* Deep near-black obsidian drifting atmospheric orbs — softened purple haze so field stays ultra-dark */}
      <div
        className={`ov-drift ov-orb-pulse absolute -top-44 left-1/2 -translate-x-1/2 w-[960px] h-[640px] rounded-full blur-[140px] ${
          isDark ? (isFull ? 'bg-[#240D6E]/20' : 'bg-[#240D6E]/12') : 'bg-[#7C3AED]/8'
        }`}
      />
      <div
        className={`ov-drift-slow absolute top-[18%] -right-40 w-[680px] h-[680px] rounded-full blur-[150px] ${
          isDark ? (isFull ? 'bg-[#3B1388]/16' : 'bg-[#3B1388]/10') : 'bg-[#A855F7]/6'
        }`}
      />
      <div
        className={`ov-drift absolute top-[46%] -left-44 w-[660px] h-[640px] rounded-full blur-[150px] ${
          isDark ? (isFull ? 'bg-[#431696]/14' : 'bg-[#431696]/9') : 'bg-[#4F1BE2]/5'
        }`}
      />
      <div
        className={`ov-drift-slow absolute -bottom-32 left-[22%] w-[700px] h-[560px] rounded-full blur-[155px] ${
          isDark ? (isFull ? 'bg-[#1E0B66]/18' : 'bg-[#1E0B66]/10') : 'bg-[#7C3AED]/4'
        }`}
      />

      {/* Softly blurred drifting aurora silk ribbons — clearly moving across near-black #010104 canvas */}
      {isDark && (
        <>
          <div
            className={`ov-silk-veil absolute top-[10%] -inset-x-[14%] h-[250px] rounded-full blur-[84px] ${
              isFull ? 'opacity-82' : 'opacity-46'
            }`}
            style={{
              background:
                'linear-gradient(100deg, transparent 4%, rgba(67,22,196,0.40) 26%, rgba(168,85,247,0.34) 50%, rgba(245,199,107,0.22) 68%, rgba(196,181,253,0.20) 82%, transparent 96%)',
            }}
          />
          <div
            className={`ov-wave-drift-slow absolute top-[46%] -inset-x-[12%] h-[225px] rounded-full blur-[90px] ${
              isFull ? 'opacity-76' : 'opacity-38'
            }`}
            style={{
              background:
                'linear-gradient(84deg, transparent 8%, rgba(91,33,182,0.36) 34%, rgba(245,199,107,0.18) 52%, rgba(168,85,247,0.30) 70%, transparent 92%)',
            }}
          />
          <div
            className={`ov-wave-drift absolute bottom-[8%] -inset-x-[10%] h-[215px] rounded-full blur-[92px] ${
              isFull ? 'opacity-70' : 'opacity-34'
            }`}
            style={{
              background:
                'linear-gradient(94deg, transparent 10%, rgba(67,22,196,0.34) 38%, rgba(168,85,247,0.28) 62%, rgba(245,199,107,0.14) 78%, transparent 92%)',
            }}
          />
        </>
      )}

      {/* Deep-space starfield dot matrix */}
      {isDark && <div className="absolute inset-0 ov-starfield ov-twinkle opacity-76 blur-[0.3px]" />}

      {/* Softly blurred floating fine champagne-gold & violet starlight particles */}
      {isDark && (
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 pointer-events-none ${isFull ? 'opacity-95' : 'opacity-60'} blur-[0.35px]`}
        />
      )}

      {/* Pointer-responsive orbital rings + orbiting nodes & thin silk gold thread curves */}
      <div ref={layerRef} className="absolute -inset-6 will-change-transform blur-[0.45px]">
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full opacity-92"
        >
          <defs>
            <linearGradient id="ovGoldThreadA" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(245,199,107,0)" />
              <stop offset="28%" stopColor="rgba(245,199,107,0.34)" />
              <stop offset="56%" stopColor="rgba(168,85,247,0.32)" />
              <stop offset="82%" stopColor="rgba(245,199,107,0.28)" />
              <stop offset="100%" stopColor="rgba(245,199,107,0)" />
            </linearGradient>
            <linearGradient id="ovGoldThreadB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(230,200,138,0)" />
              <stop offset="38%" stopColor="rgba(245,199,107,0.30)" />
              <stop offset="68%" stopColor="rgba(196,181,253,0.26)" />
              <stop offset="100%" stopColor="rgba(230,200,138,0)" />
            </linearGradient>
          </defs>
          <line x1="180" y1="0" x2="180" y2="900" stroke={strokeMain} strokeWidth="0.75" />
          <line x1="1260" y1="0" x2="1260" y2="900" stroke={strokeMain} strokeWidth="0.75" />
          {isFull && (
            <>
              <line x1="720" y1="0" x2="720" y2="900" stroke={strokeSoft} strokeWidth="0.6" strokeDasharray="3 14" />
              <line x1="0" y1="220" x2="1440" y2="220" stroke={strokeMain} strokeWidth="0.6" />
              <line x1="0" y1="680" x2="1440" y2="680" stroke={strokeMain} strokeWidth="0.6" />
            </>
          )}
          {/* Subtle silk gold thread lines drifting gracefully */}
          {isDark && (
            <>
              <path
                d="M -60 285 C 280 185, 560 365, 920 245 S 1320 170, 1500 265"
                fill="none"
                stroke="url(#ovGoldThreadA)"
                strokeWidth="1.25"
                strokeDasharray="180 90 120 90"
                className="ov-gold-thread"
              />
              <path
                d="M -40 615 C 320 705, 640 535, 980 635 S 1300 715, 1500 595"
                fill="none"
                stroke="url(#ovGoldThreadB)"
                strokeWidth="1.05"
                strokeDasharray="140 110 100 130"
                className="ov-gold-thread"
              />
            </>
          )}
          {/* Inner continuous orbital ring + glowing orbiting nodes */}
          <g className="ov-arch-rotate" style={{ transformOrigin: '720px 380px' }}>
            <circle
              cx="720"
              cy="380"
              r="310"
              fill="none"
              stroke={strokeViolet}
              strokeWidth="1"
              strokeDasharray="180 280 140 240"
            />
            {isDark && isFull && (
              <>
                <circle cx="1030" cy="380" r="10" fill="rgba(245,199,107,0.24)" />
                <circle cx="1030" cy="380" r="3.2" fill="rgba(245,199,107,0.78)" />
                <circle cx="410" cy="380" r="9" fill="rgba(168,85,247,0.26)" />
                <circle cx="410" cy="380" r="2.8" fill="rgba(196,181,253,0.82)" />
              </>
            )}
          </g>
          {/* Outer counter-rotating orbital ring + satellite nodes */}
          <g className="ov-arch-rotate-rev" style={{ transformOrigin: '720px 380px' }}>
            <circle
              cx="720"
              cy="380"
              r="465"
              fill="none"
              stroke={strokeSoft}
              strokeWidth="0.9"
              strokeDasharray="120 260 200 320"
            />
            {isDark && isFull && (
              <>
                <circle cx="720" cy="-85" r="11" fill="rgba(168,85,247,0.24)" />
                <circle cx="720" cy="-85" r="3.4" fill="rgba(216,180,254,0.82)" />
                <circle cx="1185" cy="380" r="9" fill="rgba(245,199,107,0.22)" />
                <circle cx="1185" cy="380" r="2.6" fill="rgba(245,199,107,0.74)" />
              </>
            )}
          </g>
        </svg>

        {showBeams && isDark && (
          <div
            className="ov-arch-sweep absolute inset-x-0 h-px opacity-52 blur-[0.5px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 5%, rgba(79,27,226,0.24) 38%, rgba(168,85,247,0.28) 50%, rgba(255,255,255,0.16) 64%, transparent 95%)',
            }}
          />
        )}
      </div>

      {/* Subtle breathing architectural grid overlay */}
      {showGrid && <div className="absolute inset-0 ov-ops-grid ov-grid-pulse" />}

      {/* Deep near-black obsidian #010104 edge vignette keeping drifting aurora visible while deepening field */}
      {isDark && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 76% at 50% 42%, rgba(1,1,4,0.08) 0%, rgba(1,1,4,0.38) 62%, rgba(1,1,4,0.88) 100%)',
          }}
        />
      )}
    </div>
  );
}
