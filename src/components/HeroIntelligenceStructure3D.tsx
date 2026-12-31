import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { probeWebGL } from '../lib/webgl';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Large abstract 3D intelligence structure sitting behind the centered ORVENTRA AI hero emblem.
 * Renders a serene, architectural lattice of faceted crystal geometry, precision metallic
 * orbital rings, and instanced luminous starlight particles with cursor-reactive parallax.
 */
export function HeroIntelligenceStructure3D({ className = '' }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const { supported, isSoftware: isSoftwareGl } = probeWebGL();
    if (!supported) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 360);
    const isMobile = window.innerWidth < 768;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(initW, initH, false);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x05040a, 0.052);

    let envTarget: THREE.WebGLRenderTarget | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Proceed with direct lights if environment generation fails in a restricted WebGL context
    }

    const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.1, 60);
    camera.position.set(0, 0.25, isMobile ? 10.6 : 8.6);
    camera.lookAt(0, 0.1, 0);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };

    // Warm Obsidian Royal lighting rig: champagne gold, antique bronze, royal plum
    scene.add(new THREE.HemisphereLight(0xc4b5fd, 0x0b0814, 0.85));

    const keyLight = new THREE.DirectionalLight(0xf0ebeb, 1.5);
    keyLight.position.set(5, 6, 6);
    scene.add(keyLight);

    const bronzeRim = new THREE.PointLight(0x7c3aed, 16, 20, 1.6);
    bronzeRim.position.set(-4.2, 2.2, 1.5);
    scene.add(bronzeRim);

    const plumRim = new THREE.PointLight(0x6e4766, 14, 20, 1.6);
    plumRim.position.set(4.5, -1.6, 1.0);
    scene.add(plumRim);

    const champagneGlow = new THREE.PointLight(0xc4b5fd, 7, 14, 1.8);
    champagneGlow.position.set(0, 2.8, -2.5);
    scene.add(champagneGlow);

    // Materials with varied roughness/metalness for crisp architectural depth
    const glassShellMat = new THREE.MeshPhysicalMaterial({
      color: 0x120d22,
      metalness: 0.16,
      roughness: isSoftwareGl ? 0.28 : 0.14,
      transmission: isSoftwareGl ? 0 : 0.58,
      transparent: true,
      opacity: isSoftwareGl ? 0.20 : 0.30,
      ior: 1.52,
      thickness: 0.9,
      attenuationColor: new THREE.Color(0x7c3aed),
      envMapIntensity: 1.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const brushedAlloyMat = new THREE.MeshPhysicalMaterial({
      color: 0xc4b5fd,
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.45,
      envMapIntensity: 1.3,
      transparent: true,
      opacity: 0.48,
    });

    const darkTitaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0x241a20,
      metalness: 0.88,
      roughness: 0.38,
      envMapIntensity: 1.1,
      transparent: true,
      opacity: 0.65,
    });

    const edgeCyanMat = new THREE.LineBasicMaterial({
      color: 0x7c3aed,
      transparent: true,
      opacity: 0.24,
    });

    const edgeVioletMat = new THREE.LineBasicMaterial({
      color: 0x7b5672,
      transparent: true,
      opacity: 0.20,
    });

    const edgeBlueMat = new THREE.LineBasicMaterial({
      color: 0xc4b5fd,
      transparent: true,
      opacity: 0.14,
    });

    const ringCyanMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: new THREE.Color(0x7c3aed),
      emissiveIntensity: 0.55,
      metalness: 0.88,
      roughness: 0.26,
      transparent: true,
      opacity: 0.38,
    });

    const ringVioletMat = new THREE.MeshStandardMaterial({
      color: 0x6e4766,
      emissive: new THREE.Color(0x4f1be2),
      emissiveIntensity: 0.5,
      metalness: 0.84,
      roughness: 0.32,
      transparent: true,
      opacity: 0.34,
    });

    const ringTealMat = new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: new THREE.Color(0xa855f7),
      emissiveIntensity: 0.38,
      metalness: 0.9,
      roughness: 0.28,
      transparent: true,
      opacity: 0.26,
    });

    const nodeMat = new THREE.MeshBasicMaterial({
      color: 0xf0ebeb,
      transparent: true,
      opacity: 0.72,
    });

    materials.push(
      glassShellMat,
      brushedAlloyMat,
      darkTitaniumMat,
      edgeCyanMat,
      edgeVioletMat,
      edgeBlueMat,
      ringCyanMat,
      ringVioletMat,
      ringTealMat,
      nodeMat,
    );

    const root = new THREE.Group();
    root.position.set(0, 0.35, -1.2);
    scene.add(root);

    // 1. Primary sculpted crystalline intelligence lattice (outer faceted shell)
    const outerIcoGeo = trackGeo(new THREE.IcosahedronGeometry(2.65, 1));
    const outerShell = new THREE.Mesh(outerIcoGeo, glassShellMat);
    outerShell.renderOrder = 1;
    const outerWire = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(outerIcoGeo, 1)),
      edgeCyanMat,
    );
    outerShell.add(outerWire);
    root.add(outerShell);

    // 2. Counter-rotating inner architectural wireframe polyhedron
    const innerDodecaGeo = trackGeo(new THREE.DodecahedronGeometry(1.92, 0));
    const innerWire = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(innerDodecaGeo, 1)),
      edgeVioletMat,
    );
    root.add(innerWire);

    // 3. Sculpted core four-pointed geometric crystal framing the floating hero emblem
    const coreGroup = new THREE.Group();
    const octaGeo = trackGeo(new THREE.OctahedronGeometry(1.22, 0));
    const octaWire = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(octaGeo, 1)),
      edgeBlueMat,
    );
    coreGroup.add(octaWire);
    root.add(coreGroup);

    // 4. Three precision multi-tilt orbital rings with metallic & luminous accents
    const ringGroup1 = new THREE.Group();
    const r1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.45, 0.012, 12, 140)), ringCyanMat);
    const r1Outer = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(3.52, 0.006, 8, 140)),
      brushedAlloyMat,
    );
    ringGroup1.add(r1, r1Outer);
    ringGroup1.rotation.set(Math.PI * 0.38, Math.PI * 0.14, 0.1);
    root.add(ringGroup1);

    const ringGroup2 = new THREE.Group();
    const r2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(4.15, 0.011, 12, 150)), ringVioletMat);
    ringGroup2.add(r2);
    ringGroup2.rotation.set(Math.PI * 0.56, -Math.PI * 0.24, -0.2);
    root.add(ringGroup2);

    const ringGroup3 = new THREE.Group();
    const r3 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(4.95, 0.008, 10, 160)), ringTealMat);
    ringGroup3.add(r3);
    ringGroup3.rotation.set(Math.PI * 0.44, Math.PI * 0.36, 0.3);
    root.add(ringGroup3);

    // 5. Sleek orbital arc segments (architectural calipers around the outer ring)
    const caliperGroup = new THREE.Group();
    const arcGeo = trackGeo(new THREE.TorusGeometry(3.82, 0.022, 8, 48, Math.PI * 0.28));
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(arcGeo, i % 2 === 0 ? brushedAlloyMat : darkTitaniumMat);
      seg.rotation.z = (i * Math.PI) / 2;
      caliperGroup.add(seg);
    }
    caliperGroup.rotation.set(Math.PI * 0.42, 0.22, 0);
    root.add(caliperGroup);

    // 6. Instanced floating starlight/intelligence nodes orbiting in three-dimensional depth
    const particleCount = isMobile ? 56 : 110;
    const pGeo = trackGeo(new THREE.SphereGeometry(0.026, 6, 6));
    const instancedParticles = new THREE.InstancedMesh(pGeo, nodeMat, particleCount);
    instancedParticles.frustumCulled = false;

    const paletteHex = [0x7c3aed, 0xc4b5fd, 0x8c6381, 0xa855f7, 0xf0ebeb];
    const seeds = Array.from({ length: particleCount }, (_, i) => {
      const radius = 2.6 + ((i * 73) % 100) * 0.048;
      const theta = (i / particleCount) * Math.PI * 2 + ((i * 37) % 17) * 0.14;
      const yAmp = (((i * 29) % 100) / 100 - 0.5) * 4.4;
      const speed = 0.08 + ((i * 19) % 100) * 0.0022;
      const scale = 0.55 + ((i * 43) % 100) * 0.011;
      _color.setHex(paletteHex[i % paletteHex.length]);
      instancedParticles.setColorAt(i, _color);
      return { radius, theta, yAmp, speed, scale, phase: i * 0.61 };
    });
    if (instancedParticles.instanceColor) {
      instancedParticles.instanceColor.needsUpdate = true;
    }
    root.add(instancedParticles);

    const pointerTarget = { x: 0, y: 0 };
    const pointerCur = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointerTarget.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      pointerTarget.y = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
    };
    const onPointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);

    let elapsed = 1.2;
    let lastNow = performance.now();
    let frameId = 0;
    let isVisible = true;
    let isPageVisible = !document.hidden;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const renderFrame = (dt: number, animate: boolean) => {
      const safeDt = Math.min(dt, 0.05);
      if (animate) elapsed += safeDt;

      pointerCur.x = THREE.MathUtils.damp(pointerCur.x, pointerTarget.x, 2.4, safeDt);
      pointerCur.y = THREE.MathUtils.damp(pointerCur.y, pointerTarget.y, 2.4, safeDt);

      root.rotation.y = pointerCur.x * 0.28 + Math.sin(elapsed * 0.14) * 0.08;
      root.rotation.x = pointerCur.y * 0.16 + Math.cos(elapsed * 0.11) * 0.04;

      outerShell.rotation.y = elapsed * 0.095;
      outerShell.rotation.x = Math.sin(elapsed * 0.18) * 0.14;

      innerWire.rotation.y = -elapsed * 0.14;
      innerWire.rotation.z = elapsed * 0.07;

      coreGroup.rotation.y = elapsed * 0.22;
      coreGroup.rotation.x = -elapsed * 0.11;

      ringGroup1.rotation.z = 0.1 + elapsed * 0.075;
      ringGroup2.rotation.z = -0.2 - elapsed * 0.055;
      ringGroup3.rotation.z = 0.3 + elapsed * 0.038;
      caliperGroup.rotation.z = -elapsed * 0.065;

      for (let i = 0; i < particleCount; i++) {
        const s = seeds[i];
        const angle = s.theta + elapsed * s.speed;
        const driftY = s.yAmp + Math.sin(elapsed * 0.45 + s.phase) * 0.22;
        const pulse = s.scale * (0.85 + Math.sin(elapsed * 1.4 + s.phase) * 0.2);
        _dummy.position.set(
          Math.cos(angle) * s.radius,
          driftY,
          Math.sin(angle) * s.radius * 0.72,
        );
        _dummy.scale.setScalar(pulse);
        _dummy.updateMatrix();
        instancedParticles.setMatrixAt(i, _dummy.matrix);
      }
      instancedParticles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
    };

    const scheduleNext = () => {
      if (disposed || prefersReduced || !isVisible || !isPageVisible) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = (now - lastNow) * 0.001;
      lastNow = now;
      renderFrame(dt, true);
      scheduleNext();
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    renderFrame(0.016, !prefersReduced);
    if (!prefersReduced) scheduleNext();

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 320);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (prefersReduced || !isVisible || !isPageVisible) {
          renderer.render(scene, camera);
        }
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
            cancelAnimationFrame(frameId);
            window.clearTimeout(frameId);
          }
        }
      },
      { threshold: 0.03 },
    );
    io.observe(container);

    const onVis = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible && isVisible && !prefersReduced && !disposed) {
        lastNow = performance.now();
        scheduleNext();
      } else {
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
      }
    };
    document.addEventListener('visibilitychange', onVis);

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('webglcontextlost', onLost);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTarget?.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) container.removeChild(canvas);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 w-full h-full pointer-events-none select-none ${className}`}
      aria-hidden="true"
    />
  );
}
