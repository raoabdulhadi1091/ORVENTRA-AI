import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface CoreNodeInfo {
  id: string;
  label: string;
  color: number;
}

export const CORE_SPECIALISTS: CoreNodeInfo[] = [
  { id: 'coordinator', label: 'Coordinator', color: 0x38bdf8 },
  { id: 'research', label: 'Web Research', color: 0x22d3ee },
  { id: 'documents', label: 'Document Parser', color: 0xa78bfa },
  { id: 'data', label: 'Data Intelligence', color: 0x60a5fa },
  { id: 'synthesis', label: 'Synthesis Engine', color: 0x34d399 },
];

export function IntelligenceCore3D({
  active = false,
  className = '',
  size = 'lg',
  selectedNodeIndex = null,
  onSelectNode,
}: {
  active?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  selectedNodeIndex?: number | null;
  onSelectNode?: (index: number | null) => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef(active);
  const selectedRef = useRef<number | null>(selectedNodeIndex);
  const onSelectRef = useRef(onSelectNode);

  activeRef.current = active;
  selectedRef.current = selectedNodeIndex;
  onSelectRef.current = onSelectNode;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 320;
    const isMobile = window.innerWidth < 768;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 0.32, 6.05);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Lighting rig
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.4);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.8);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    const violetLight = new THREE.PointLight(0x8b5cf6, 4.2, 10);
    violetLight.position.set(0, 2.2, 1.5);
    scene.add(violetLight);

    const hemi = new THREE.HemisphereLight(0xa78bfa, 0x04060b, 1.0);
    scene.add(hemi);

    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    // 1. Central Coordinator energy nucleus (bright plasma heart + machined obsidian facet cage)
    const heartGeo = new THREE.OctahedronGeometry(0.42, 1);
    const heartMat = new THREE.MeshBasicMaterial({
      color: 0xeaf6ff,
      transparent: true,
      opacity: 0.96,
    });
    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    coreGroup.add(heartMesh);

    const innerGeo = new THREE.IcosahedronGeometry(0.68, 1);
    const innerMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1224,
      emissive: 0x0891b2,
      emissiveIntensity: 0.62,
      metalness: 0.92,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.86,
    });
    const innerCore = new THREE.Mesh(innerGeo, innerMat);
    coreGroup.add(innerCore);

    // Inner bright plasma glow sphere
    const haloGeo = new THREE.SphereGeometry(0.92, 24, 24);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x22e6ff,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSphere = new THREE.Mesh(haloGeo, haloMat);
    coreGroup.add(haloSphere);

    // 2. Geodesic wireframe shell
    const shellGeo = new THREE.IcosahedronGeometry(1.16, 2);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      wireframe: true,
      transparent: true,
      opacity: 0.36,
      roughness: 0.24,
      metalness: 0.78,
    });
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    coreGroup.add(shellMesh);

    // 3. Outer precision gimbal rings
    const ringGeo1 = new THREE.TorusGeometry(1.62, 0.017, 12, 96);
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0284c7,
      emissiveIntensity: 0.42,
      metalness: 0.92,
      roughness: 0.18,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI * 0.38;
    coreGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(1.94, 0.013, 12, 96);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.32,
      metalness: 0.92,
      roughness: 0.22,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.y = Math.PI * 0.32;
    ring2.rotation.x = -Math.PI * 0.2;
    coreGroup.add(ring2);

    const ringGeo3 = new THREE.TorusGeometry(2.26, 0.008, 10, 96);
    const ringMat3 = new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      transparent: true,
      opacity: 0.56,
      metalness: 0.88,
      roughness: 0.24,
    });
    const ring3 = new THREE.Mesh(ringGeo3, ringMat3);
    ring3.rotation.x = Math.PI * 0.52;
    ring3.rotation.z = Math.PI * 0.18;
    coreGroup.add(ring3);

    // 3b. Instanced precision radial telemetry calibration tick ring
    const tickCount = isMobile ? 36 : 60;
    const tickGeo = new THREE.BoxGeometry(0.012, 0.085, 0.012);
    const tickMat = new THREE.MeshBasicMaterial({
      color: 0x7ce8ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tickRing = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
    const tickDummy = new THREE.Object3D();
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const major = i % 5 === 0;
      tickDummy.position.set(Math.cos(a) * 2.48, Math.sin(a) * 2.48, 0);
      tickDummy.rotation.set(0, 0, a - Math.PI / 2);
      tickDummy.scale.set(major ? 1.4 : 0.85, major ? 1.85 : 0.72, 1);
      tickDummy.updateMatrix();
      tickRing.setMatrixAt(i, tickDummy.matrix);
    }
    tickRing.instanceMatrix.needsUpdate = true;
    const tickGroup = new THREE.Group();
    tickGroup.rotation.x = Math.PI * 0.44;
    tickGroup.rotation.y = -Math.PI * 0.14;
    tickGroup.add(tickRing);
    coreGroup.add(tickGroup);

    // 4. Interactive specialist agent nodes (12 satellites; first 4 map cleanly to interactive roles)
    const nodeCount = isMobile ? 9 : 12;
    const nodeMeshes: THREE.Mesh[] = [];
    const nodeGeo = new THREE.SphereGeometry(0.082, 16, 16);
    const nodeRingGeo = new THREE.RingGeometry(0.115, 0.15, 24);
    const nodeRings: THREE.Mesh[] = [];
    const palette = [0x22d3ee, 0xa78bfa, 0x60a5fa, 0x34d399];

    for (let i = 0; i < nodeCount; i++) {
      const hex = palette[i % palette.length];
      const mat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: hex,
        emissiveIntensity: 0.9,
        roughness: 0.18,
        metalness: 0.5,
      });
      const mesh = new THREE.Mesh(nodeGeo, mat);
      mesh.userData = { nodeIndex: i };
      coreGroup.add(mesh);
      nodeMeshes.push(mesh);

      const rMat = new THREE.MeshBasicMaterial({
        color: hex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(nodeRingGeo, rMat);
      coreGroup.add(rMesh);
      nodeRings.push(rMesh);
    }

    // 5. Dynamic connection paths linking Coordinator -> every orbiting specialist node
    const linkPositions = new Float32Array(nodeCount * 2 * 3);
    const linkColors = new Float32Array(nodeCount * 2 * 3);
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPositions, 3));
    linkGeo.setAttribute('color', new THREE.BufferAttribute(linkColors, 3));
    const linkMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const linkLines = new THREE.LineSegments(linkGeo, linkMat);
    coreGroup.add(linkLines);

    // 6. Travelling signal packets moving along Coordinator -> Specialist connections
    const packetCount = nodeCount;
    const packetPositions = new Float32Array(packetCount * 3);
    const packetGeo = new THREE.BufferGeometry();
    packetGeo.setAttribute('position', new THREE.BufferAttribute(packetPositions, 3));
    const packetMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.085,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const packets = new THREE.Points(packetGeo, packetMat);
    coreGroup.add(packets);

    // 7. Fine atmospheric stardust halo
    const dustCount = isMobile ? 75 : 165;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 1.45 + Math.random() * 1.65;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      dustPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      dustPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      dustPositions[i * 3 + 2] = r * Math.cos(phi);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0x60a5fa,
      size: 0.032,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    coreGroup.add(dust);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Pointer perspective tracking + raycasting selection
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    let pointerTargetX = 0;
    let pointerTargetY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
      pointerTargetX = (nx - 0.5) * 0.55;
      pointerTargetY = (ny - 0.5) * 0.4;
      pointerNDC.x = nx * 2 - 1;
      pointerNDC.y = -(ny * 2 - 1);
    };

    const onClick = (e: MouseEvent) => {
      if (!onSelectRef.current) return;
      const rect = container.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects([innerCore, ...nodeMeshes], false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        if (hitObj === innerCore) {
          onSelectRef.current(0);
        } else {
          const rawIdx = (hitObj.userData?.nodeIndex as number) ?? 0;
          const mapped = (rawIdx % 4) + 1;
          onSelectRef.current(mapped);
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('click', onClick);

    // Pause when offscreen or tab hidden
    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    const onVisibility = () => {
      if (document.hidden) isVisible = false;
      else isVisible = true;
    };
    document.addEventListener('visibilitychange', onVisibility);

    let frameId = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    let disposed = false;

    const tmpC = new THREE.Color();
    const dimC = new THREE.Color(0x1e3a8a);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 8);
    };

    const tick = () => {
      if (disposed) return;
      if (!isVisible && !isSoftwareGl) {
        frameId = requestAnimationFrame(tick);
        return;
      }

      const now = performance.now();
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const speedMult = activeRef.current ? 1.55 : 1.0;
      const sel = selectedRef.current; // null | 0(coordinator) | 1..4(specialists)
      elapsed += delta * speedMult;

      // Central nucleus breathing & illumination
      innerCore.rotation.y += delta * 0.42 * speedMult;
      innerCore.rotation.x += delta * 0.22 * speedMult;
      heartMesh.rotation.y -= delta * 0.65 * speedMult;
      heartMesh.rotation.z += delta * 0.3 * speedMult;
      const coordHighlight = sel === 0;
      const breath =
        1 +
        Math.sin(elapsed * 2.2) * (activeRef.current ? 0.065 : 0.035) +
        (coordHighlight ? 0.09 : 0);
      innerCore.scale.setScalar(breath);
      heartMesh.scale.setScalar(0.92 + Math.sin(elapsed * 3.1) * 0.08 + (coordHighlight ? 0.16 : 0));
      innerMat.emissiveIntensity = coordHighlight ? 1.4 : activeRef.current ? 0.82 : 0.56;
      haloSphere.scale.setScalar(breath * 1.12);
      haloMat.opacity = coordHighlight ? 0.26 : 0.12;

      shellMesh.rotation.y -= delta * 0.17 * speedMult;
      shellMesh.rotation.z += delta * 0.1 * speedMult;

      ring1.rotation.z += delta * 0.32 * speedMult;
      ring2.rotation.x += delta * 0.25 * speedMult;
      ring2.rotation.z -= delta * 0.16 * speedMult;
      ring3.rotation.y += delta * 0.2 * speedMult;
      tickGroup.rotation.z -= delta * 0.08 * speedMult;
      dust.rotation.y += delta * 0.07 * speedMult;

      const lPos = linkGeo.attributes.position as THREE.BufferAttribute;
      const lCol = linkGeo.attributes.color as THREE.BufferAttribute;
      const pPos = packetGeo.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < nodeCount; i++) {
        const angle = (i / nodeCount) * Math.PI * 2 + elapsed * 0.24;
        const radius = i % 3 === 0 ? 1.62 : i % 3 === 1 ? 1.94 : 2.26;
        const tilt = i % 3 === 0 ? Math.PI * 0.38 : i % 3 === 1 ? -Math.PI * 0.2 : Math.PI * 0.52;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * Math.sin(tilt) * radius * 0.72;
        const z = Math.sin(angle) * Math.cos(tilt) * radius * 0.85;

        const mesh = nodeMeshes[i];
        mesh.position.set(x, y, z);

        const mappedRole = (i % 4) + 1;
        const isHighlighted = sel === mappedRole || sel === 0;
        const isFocused = sel === mappedRole;

        const s = isFocused
          ? 1.55 + Math.sin(elapsed * 5 + i) * 0.18
          : isHighlighted
            ? 1.1 + Math.sin(elapsed * 3.5 + i) * 0.15
            : 0.86 + Math.sin(elapsed * 2.6 + i) * 0.14;
        mesh.scale.setScalar(s);

        const mMat = mesh.material as THREE.MeshStandardMaterial;
        mMat.emissiveIntensity = isFocused ? 2.2 : isHighlighted ? 1.2 : 0.72;

        const rMesh = nodeRings[i];
        rMesh.position.set(x, y, z);
        rMesh.lookAt(camera.position);
        rMesh.scale.setScalar(isFocused ? 2.1 + Math.sin(elapsed * 4) * 0.25 : 1.0 + Math.sin(elapsed * 2 + i) * 0.12);
        const rMat = rMesh.material as THREE.MeshBasicMaterial;
        rMat.opacity = isFocused ? 0.88 : isHighlighted ? 0.42 : 0.22;

        // Update link from origin -> node
        const base = i * 6;
        lPos.array[base] = 0;
        lPos.array[base + 1] = 0;
        lPos.array[base + 2] = 0;
        lPos.array[base + 3] = x;
        lPos.array[base + 4] = y;
        lPos.array[base + 5] = z;

        if (isFocused || coordHighlight) {
          tmpC.setHex(palette[i % palette.length]);
        } else if (sel !== null) {
          tmpC.copy(dimC).multiplyScalar(0.35);
        } else {
          tmpC.setHex(palette[i % palette.length]).multiplyScalar(0.42);
        }

        lCol.array[base] = tmpC.r;
        lCol.array[base + 1] = tmpC.g;
        lCol.array[base + 2] = tmpC.b;
        lCol.array[base + 3] = tmpC.r * (isFocused ? 1.2 : 0.65);
        lCol.array[base + 4] = tmpC.g * (isFocused ? 1.2 : 0.65);
        lCol.array[base + 5] = tmpC.b * (isFocused ? 1.2 : 0.65);

        // Moving signal packet along the path
        const t = (elapsed * (isFocused ? 1.15 : 0.45) + i * 0.23) % 1;
        const pBase = i * 3;
        pPos.array[pBase] = x * t;
        pPos.array[pBase + 1] = y * t;
        pPos.array[pBase + 2] = z * t;
      }

      lPos.needsUpdate = true;
      lCol.needsUpdate = true;
      pPos.needsUpdate = true;

      // Smooth pointer perspective sway for both group & camera
      coreGroup.rotation.y = THREE.MathUtils.damp(coreGroup.rotation.y, pointerTargetX, 3.0, delta);
      coreGroup.rotation.x = THREE.MathUtils.damp(coreGroup.rotation.x, pointerTargetY, 3.0, delta);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, pointerTargetX * 0.8, 2.4, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 0.32 - pointerTargetY * 0.6, 2.4, delta);
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVisibility);
      io.disconnect();
      resizeObserver.disconnect();
      heartGeo.dispose();
      heartMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      tickGeo.dispose();
      tickMat.dispose();
      shellGeo.dispose();
      shellMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      ringGeo3.dispose();
      ringMat3.dispose();
      nodeGeo.dispose();
      nodeMeshes.forEach((m) => (m.material as THREE.Material).dispose());
      nodeRingGeo.dispose();
      nodeRings.forEach((r) => (r.material as THREE.Material).dispose());
      linkGeo.dispose();
      linkMat.dispose();
      packetGeo.dispose();
      packetMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  const heightCls =
    size === 'sm' ? 'h-48' : size === 'md' ? 'h-64' : 'h-72 sm:h-80 lg:h-[370px]';

  return (
    <div
      ref={mountRef}
      className={`relative w-full ${heightCls} select-none cursor-pointer ${className}`}
      aria-label="Interactive 3D ORVENTRA Intelligence Core — click nodes to inspect agents"
    />
  );
}
