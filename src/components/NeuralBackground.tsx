import { useEffect, useRef } from 'react';

interface ParticleNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  depth: number; // 0.35 (far) -> 1.0 (near)
  r: number;
  pulsePhase: number;
  pulseSpeed: number;
  hueIndex: number; // 0 cyan, 1 blue, 2 violet
}

interface SignalPulse {
  fromIdx: number;
  toIdx: number;
  progress: number;
  speed: number;
  color: string;
}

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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isMobile = window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75);

    let width = window.innerWidth;
    let height = window.innerHeight;
    const setSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    setSize();

    const densityBase = intensity === 'full' ? 25000 : 42000;
    const maxCount = isMobile ? 28 : intensity === 'full' ? 58 : 34;
    const nodeCount = Math.min(maxCount, Math.max(18, Math.floor((width * height) / densityBase)));

    const paletteDark = ['34, 211, 238', '59, 130, 246', '139, 92, 246'];
    const paletteLight = ['8, 145, 178', '37, 99, 235', '124, 58, 237'];
    const palette = isDark ? paletteDark : paletteLight;

    const nodes: ParticleNode[] = Array.from({ length: nodeCount }, (_, idx) => {
      const depth = 0.35 + (idx % 3) * 0.32 + Math.random() * 0.1;
      const speed = (0.12 + Math.random() * 0.22) * depth;
      const angle = Math.random() * Math.PI * 2;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        depth,
        r: (0.9 + Math.random() * 1.35) * (0.65 + depth * 0.55),
        pulsePhase: Math.random() * Math.PI * 2,
        pulseSpeed: 0.015 + Math.random() * 0.025,
        hueIndex: idx % 3,
      };
    });

    const signals: SignalPulse[] = [];
    let spawnTimer = 0;

    let mouseX = -9999;
    let mouseY = -9999;
    let scrollOffset = window.scrollY;
    let animId = 0;
    let paused = false;

    const onResize = () => setSize();
    const onPointer = (e: PointerEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    const onScroll = () => {
      scrollOffset = window.scrollY;
    };
    const onVisibility = () => {
      paused = document.hidden;
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    const alphaMult = intensity === 'full' ? 1 : 0.48;
    const linkDist = isMobile ? 125 : 162;

    let orbitalAngle = 0;

    const draw = () => {
      animId = requestAnimationFrame(draw);
      if (paused) return;

      ctx.clearRect(0, 0, width, height);
      orbitalAngle += 0.0014;

      // Subtle atmospheric orbital arcs shifting gently with scroll depth
      if (intensity === 'full') {
        const cx = width * 0.5 + (mouseX > -9000 ? (mouseX - width * 0.5) * 0.015 : 0);
        const cy = height * 0.44 - ((scrollOffset * 0.04) % (height * 0.35));
        const maxR = Math.min(width, height) * 0.56;
        ctx.save();
        ctx.translate(cx, cy);

        ctx.rotate(orbitalAngle);
        ctx.beginPath();
        ctx.arc(0, 0, maxR, -0.35, 1.35);
        ctx.strokeStyle = isDark ? 'rgba(34, 230, 255, 0.09)' : 'rgba(37, 99, 235, 0.06)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, maxR, Math.PI - 0.5, Math.PI + 1.05);
        ctx.strokeStyle = isDark ? 'rgba(124, 107, 255, 0.085)' : 'rgba(124, 58, 237, 0.055)';
        ctx.stroke();

        ctx.rotate(-orbitalAngle * 2.1);
        ctx.beginPath();
        ctx.arc(0, 0, maxR * 0.72, 0.4, 2.1);
        ctx.setLineDash([4, 10]);
        ctx.strokeStyle = isDark ? 'rgba(59, 130, 246, 0.08)' : 'rgba(37, 99, 235, 0.045)';
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Update nodes & draw organic network
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        n.pulsePhase += n.pulseSpeed;

        if (n.x < -20) n.x = width + 20;
        if (n.x > width + 20) n.x = -20;
        if (n.y < -20) n.y = height + 20;
        if (n.y > height + 20) n.y = -20;

        // Parallax Y offset based on depth plane
        const drawY = ((n.y - scrollOffset * 0.08 * n.depth) % (height + 40) + (height + 40)) % (height + 40) - 20;
        const rgb = palette[n.hueIndex];
        const pulse = 0.55 + Math.sin(n.pulsePhase) * 0.45;

        // Interconnect nearby nodes on compatible depths
        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          if (Math.abs(n.depth - m.depth) > 0.5) continue;
          const mDrawY =
            ((m.y - scrollOffset * 0.08 * m.depth) % (height + 40) + (height + 40)) % (height + 40) - 20;
          const dx = n.x - m.x;
          const dy = drawY - mDrawY;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const strength = 1 - dist / linkDist;
            const alpha = strength * (isDark ? 0.16 : 0.08) * alphaMult;
            ctx.beginPath();
            ctx.moveTo(n.x, drawY);
            ctx.lineTo(m.x, mDrawY);
            ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.55 + strength * 0.5;
            ctx.stroke();

            // Periodically spawn travelling neural signal packets
            spawnTimer++;
            if (signals.length < (isMobile ? 4 : 11) && spawnTimer > 42 && Math.random() < 0.03) {
              spawnTimer = 0;
              signals.push({
                fromIdx: i,
                toIdx: j,
                progress: 0,
                speed: 0.012 + Math.random() * 0.016,
                color: palette[(i + j) % 3],
              });
            }
          }
        }

        // Pointer reactive filament
        if (!isMobile) {
          const mdx = n.x - mouseX;
          const mdy = drawY - mouseY;
          const mdist = Math.hypot(mdx, mdy);
          if (mdist < 200) {
            const strength = 1 - mdist / 200;
            const alpha = strength * (isDark ? 0.34 : 0.14) * alphaMult;
            ctx.beginPath();
            ctx.moveTo(n.x, drawY);
            ctx.lineTo(mouseX, mouseY);
            ctx.strokeStyle = `rgba(${isDark ? '34, 211, 238' : '37, 99, 235'}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.8 + strength * 0.6;
            ctx.stroke();
          }
        }

        // Periodic glowing halo around illuminated nodes
        if (pulse > 0.72) {
          const haloR = n.r * (2.6 + pulse * 1.4);
          const grad = ctx.createRadialGradient(n.x, drawY, 0, n.x, drawY, haloR);
          grad.addColorStop(0, `rgba(${rgb}, ${(isDark ? 0.32 : 0.16) * alphaMult * pulse})`);
          grad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.beginPath();
          ctx.arc(n.x, drawY, haloR, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
        }

        // Crisp core particle dot
        ctx.beginPath();
        ctx.arc(n.x, drawY, n.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${((isDark ? 0.42 : 0.24) + pulse * 0.32) * alphaMult})`;
        ctx.fill();
      }

      // Draw moving neural communication pulses along active links
      for (let s = signals.length - 1; s >= 0; s--) {
        const sig = signals[s];
        sig.progress += sig.speed;
        if (sig.progress >= 1) {
          signals.splice(s, 1);
          continue;
        }
        const a = nodes[sig.fromIdx];
        const b = nodes[sig.toIdx];
        if (!a || !b) {
          signals.splice(s, 1);
          continue;
        }
        const aY = ((a.y - scrollOffset * 0.08 * a.depth) % (height + 40) + (height + 40)) % (height + 40) - 20;
        const bY = ((b.y - scrollOffset * 0.08 * b.depth) % (height + 40) + (height + 40)) % (height + 40) - 20;
        const px = a.x + (b.x - a.x) * sig.progress;
        const py = aY + (bY - aY) * sig.progress;
        const fade = Math.sin(sig.progress * Math.PI);

        const g = ctx.createRadialGradient(px, py, 0, px, py, 8);
        g.addColorStop(0, `rgba(${sig.color}, ${(0.95 * fade * alphaMult).toFixed(3)})`);
        g.addColorStop(1, `rgba(${sig.color}, 0)`);
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(241, 245, 249, ${(0.95 * fade * alphaMult).toFixed(3)})`;
        ctx.fill();
      }
    };

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, isDark, intensity]);

  if (!enabled) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
      {/* Deep animated atmospheric luminous layers */}
      <div
        className={`ov-drift absolute -top-48 left-[8%] w-[640px] h-[640px] rounded-full blur-[130px] ${
          isDark
            ? intensity === 'full'
              ? 'bg-[#2563EB]/16'
              : 'bg-[#2563EB]/8'
            : 'bg-[#3B82F6]/8'
        }`}
      />
      <div
        className={`ov-drift-slow absolute top-[28%] -right-40 w-[580px] h-[580px] rounded-full blur-[140px] ${
          isDark
            ? intensity === 'full'
              ? 'bg-[#7C3AED]/14'
              : 'bg-[#7C3AED]/7'
            : 'bg-[#8B5CF6]/7'
        }`}
      />
      <div
        className={`ov-drift absolute bottom-[4%] left-[18%] w-[520px] h-[520px] rounded-full blur-[130px] ${
          isDark
            ? intensity === 'full'
              ? 'bg-[#06B6D4]/12'
              : 'bg-[#06B6D4]/5'
            : 'bg-[#0891B2]/6'
        }`}
      />

      {/* Soft sweeping ambient light beam */}
      {showBeams && isDark && (
        <div
          className="ov-light-beam absolute top-[15%] -left-1/4 w-[65vw] h-[220px] blur-[80px]"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(56,189,248,0.12), rgba(139,92,246,0.09), transparent)',
          }}
        />
      )}

      {/* Subtle spatial grid + perspective floor */}
      {showGrid && (
        <>
          <div className="absolute inset-0 ov-ops-grid opacity-30" />
          {intensity === 'full' && (
            <div className="hidden md:block absolute bottom-0 inset-x-0 h-[36vh] overflow-hidden opacity-35">
              <div className="ov-perspective-grid w-full h-[200%]" />
            </div>
          )}
        </>
      )}

      {/* Multi-depth intelligent particle & signal canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 opacity-90" />
    </div>
  );
}
