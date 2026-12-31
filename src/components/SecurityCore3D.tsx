import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { probeWebGL } from '../lib/webgl';

export function SecurityCore3D({ className = '' }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const { supported, isSoftware: isSoftwareGl } = probeWebGL();
    if (!supported) {
      setFallback(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;

    const initW = Math.max(container.clientWidth, 240);
    const initH = Math.max(container.clientHeight, 260);
    const isMobile = window.innerWidth < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : isMobile ? 1.5 : 2));
    renderer.setSize(initW, initH, false);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    let envTarget: THREE.WebGLRenderTarget | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Proceed with direct lighting if environment generation fails
    }

    const camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 40);
    camera.position.set(0, 0.35, isMobile ? 7.2 : 6.2);
    camera.lookAt(0, 0, 0);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };

    // Lighting matching Obsidian Royal bronze/champagne/sage security accents
    scene.add(new THREE.HemisphereLight(0xc4b5fd, 0x0b0814, 1.0));
    const keyLight = new THREE.DirectionalLight(0xf0ebeb, 2.2);
    keyLight.position.set(4, 5, 4);
    scene.add(keyLight);

    const bronzeRim = new THREE.DirectionalLight(0x7c3aed, 2.4);
    bronzeRim.position.set(-4.5, 2, -2);
    scene.add(bronzeRim);

    const emeraldCoreLight = new THREE.PointLight(0xc4b5fd, 7.0, 8, 1.5);
    scene.add(emeraldCoreLight);

    // Materials
    const alloyMat = new THREE.MeshPhysicalMaterial({
      color: 0xc4b5fd,
      metalness: 0.94,
      roughness: 0.22,
      clearcoat: 0.72,
      envMapIntensity: 1.45,
    });

    const obsidianMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b1419,
      metalness: 0.88,
      roughness: 0.32,
      clearcoat: 0.85,
      envMapIntensity: 1.3,
    });

    const glassShieldMat = new THREE.MeshPhysicalMaterial({
      color: 0xa855f7,
      metalness: 0.10,
      roughness: isSoftwareGl ? 0.22 : 0.12,
      transmission: isSoftwareGl ? 0 : 0.74,
      transparent: true,
      opacity: isSoftwareGl ? 0.26 : 0.84,
      ior: 1.54,
      thickness: 0.7,
      attenuationColor: new THREE.Color(0x7c3aed),
      envMapIntensity: 1.35,
      side: THREE.DoubleSide,
    });

    const coreEmissiveMat = new THREE.MeshStandardMaterial({
      color: 0xf0ebeb,
      emissive: new THREE.Color(0x7c3aed),
      emissiveIntensity: 1.9,
      roughness: 0.18,
      metalness: 0.25,
    });

    const cyanLineMat = new THREE.LineBasicMaterial({
      color: 0x7c3aed,
      transparent: true,
      opacity: 0.54,
    });

    const violetLineMat = new THREE.LineBasicMaterial({
      color: 0x8d6383,
      transparent: true,
      opacity: 0.44,
    });

    const packetMat = new THREE.MeshBasicMaterial({ color: 0xc4b5fd });

    materials.push(
      alloyMat,
      obsidianMat,
      glassShieldMat,
      coreEmissiveMat,
      cyanLineMat,
      violetLineMat,
      packetMat,
    );

    const root = new THREE.Group();
    scene.add(root);

    // 1. Inner pulsing crystalline security core
    const innerCore = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.68, 0)),
      coreEmissiveMat,
    );
    root.add(innerCore);

    // 2. Faceted geometric glass containment vault
    const vaultGeo = trackGeo(new THREE.IcosahedronGeometry(1.18, 0));
    const vaultMesh = new THREE.Mesh(vaultGeo, glassShieldMat);
    const vaultWire = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(vaultGeo, 1)),
      cyanLineMat,
    );
    vaultMesh.add(vaultWire);
    root.add(vaultMesh);

    // 3. Interlocking metallic gyroscope frames
    const frameGroup1 = new THREE.Group();
    const frameGeo1 = trackGeo(new THREE.TorusGeometry(1.62, 0.042, 8, 6));
    const frame1 = new THREE.Mesh(frameGeo1, alloyMat);
    frameGroup1.add(frame1);
    root.add(frameGroup1);

    const frameGroup2 = new THREE.Group();
    const frameGeo2 = trackGeo(new THREE.TorusGeometry(1.92, 0.036, 8, 6));
    const frame2 = new THREE.Mesh(frameGeo2, obsidianMat);
    const frame2Edge = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(frameGeo2, 22)),
      violetLineMat,
    );
    frameGroup2.add(frame2, frame2Edge);
    root.add(frameGroup2);

    // 4. Orbiting beveled architectural shield plates (6 hexagonal guards)
    const shieldGroup = new THREE.Group();
    const shieldGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.24, 0.07, 6));
    const shieldNodes: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const plate = new THREE.Mesh(shieldGeo, i % 2 === 0 ? obsidianMat : alloyMat);
      plate.position.set(Math.cos(a) * 1.98, Math.sin(a * 2) * 0.35, Math.sin(a) * 1.98);
      plate.lookAt(0, 0, 0);
      plate.rotateX(Math.PI * 0.5);
      shieldGroup.add(plate);
      shieldNodes.push(plate);
    }
    root.add(shieldGroup);

    // 5. Animated security verification signal packets along diagonal orbital paths
    const signalGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.09, 0.09));
    const signals = Array.from({ length: 4 }, (_, i) => {
      const m = new THREE.Mesh(signalGeo, packetMat);
      root.add(m);
      return { mesh: m, radius: i % 2 === 0 ? 1.62 : 1.92, phase: (i / 4) * Math.PI * 2, speed: 0.95 + i * 0.2 };
    });

    const pointerTarget = { x: 0, y: 0 };
    const pointerCur = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      pointerTarget.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      pointerTarget.y = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    let elapsed = 0.5;
    let lastNow = performance.now();
    let rafId = 0;
    let softTimer = 0;
    let isVisible = true;
    let isPageVisible = !document.hidden;
    let disposed = false;

    const renderFrame = (dt: number, animate: boolean) => {
      const safeDt = Math.min(dt, 0.05);
      if (animate) elapsed += safeDt;

      pointerCur.x = THREE.MathUtils.damp(pointerCur.x, pointerTarget.x, 3.5, safeDt);
      pointerCur.y = THREE.MathUtils.damp(pointerCur.y, pointerTarget.y, 3.5, safeDt);

      root.rotation.y = pointerCur.x * 0.35 + elapsed * 0.14;
      root.rotation.x = pointerCur.y * 0.22 + Math.sin(elapsed * 0.32) * 0.12;

      innerCore.rotation.y = -elapsed * 0.9;
      innerCore.rotation.x = elapsed * 0.55;
      const pulse = 1 + Math.sin(elapsed * 2.1) * 0.08;
      innerCore.scale.setScalar(pulse);
      emeraldCoreLight.intensity = 6.8 + Math.sin(elapsed * 2.1) * 1.8;

      vaultMesh.rotation.y = elapsed * 0.28;
      vaultMesh.rotation.z = Math.sin(elapsed * 0.24) * 0.16;

      frameGroup1.rotation.x = elapsed * 0.42 + 0.5;
      frameGroup1.rotation.y = elapsed * 0.22;

      frameGroup2.rotation.y = -elapsed * 0.35;
      frameGroup2.rotation.z = elapsed * 0.26 + 0.8;

      shieldGroup.rotation.y = -elapsed * 0.2;
      shieldNodes.forEach((node, i) => {
        const a = (i / 6) * Math.PI * 2;
        node.position.y = Math.sin(elapsed * 1.1 + i * 1.05) * 0.42;
        node.position.x = Math.cos(a) * 1.98;
        node.position.z = Math.sin(a) * 1.98;
        node.lookAt(0, 0, 0);
        node.rotateX(Math.PI * 0.5);
      });

      signals.forEach((s, idx) => {
        const t = elapsed * s.speed + s.phase;
        if (idx % 2 === 0) {
          s.mesh.position.set(
            Math.cos(t) * s.radius,
            Math.sin(t) * s.radius * 0.45,
            Math.sin(t) * s.radius * 0.88,
          );
        } else {
          s.mesh.position.set(
            Math.cos(t) * s.radius * 0.72,
            Math.cos(t) * s.radius * 0.68,
            Math.sin(t) * s.radius,
          );
        }
        s.mesh.rotation.set(t, t * 1.2, 0);
      });

      renderer.render(scene, camera);
    };

    const scheduleNext = () => {
      if (disposed || prefersReduced || !isVisible || !isPageVisible) return;
      if (isSoftwareGl) {
        softTimer = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 44);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = (now - lastNow) * 0.001;
      lastNow = now;
      renderFrame(dt, true);
      scheduleNext();
    };

    renderFrame(0.016, !prefersReduced);
    if (!prefersReduced) scheduleNext();

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 200);
        const h = Math.max(entry.contentRect.height, 220);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (prefersReduced || !isVisible || !isPageVisible) renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        const nextVis = Boolean(entries[0]?.isIntersecting);
        if (nextVis !== isVisible) {
          isVisible = nextVis;
          if (isVisible && isPageVisible && !prefersReduced && !disposed) {
            lastNow = performance.now();
            scheduleNext();
          } else {
            cancelAnimationFrame(rafId);
            window.clearTimeout(softTimer);
          }
        }
      },
      { threshold: 0.05 },
    );
    io.observe(container);

    const onVis = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible && isVisible && !prefersReduced && !disposed) {
        lastNow = performance.now();
        scheduleNext();
      } else {
        cancelAnimationFrame(rafId);
        window.clearTimeout(softTimer);
      }
    };
    document.addEventListener('visibilitychange', onVis);

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(rafId);
      window.clearTimeout(softTimer);
      setFallback(true);
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(softTimer);
      resizeObserver.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('webglcontextlost', onLost);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTarget?.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) container.removeChild(canvas);
    };
  }, []);

  if (fallback) {
    return (
      <div
        className={`relative w-full h-[300px] sm:h-[340px] lg:h-[380px] flex items-center justify-center select-none pointer-events-none ${className}`}
        aria-label="ORVENTRA AI security architecture diagram"
      >
        <div className="relative flex items-center justify-center w-60 h-60">
          <div className="absolute inset-0 rounded-full border border-white/[0.08]" />
          <div className="absolute inset-6 rounded-full border border-dashed border-[#A855F7]/30" />
          <div className="absolute inset-12 rounded-full border border-[#7DD99A]/25 bg-[radial-gradient(circle,rgba(125,217,154,0.14)_0%,rgba(124,58,237,0.12)_55%,transparent_80%)]" />
          <svg viewBox="0 0 64 64" className="relative w-16 h-16 text-[#E9D5FF]" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M32 6 52 14v16c0 13.4-8.5 23.6-20 28C20.5 53.6 12 43.4 12 30V14L32 6Z" fill="rgba(124,58,237,0.2)" />
            <path d="m23.5 32.5 5.5 5.5 11.5-12" stroke="#7DD99A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-[300px] sm:h-[340px] lg:h-[380px] select-none pointer-events-none ${className}`}
      aria-label="ORVENTRA AI 3D security architecture core"
    />
  );
}
