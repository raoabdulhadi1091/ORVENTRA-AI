import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { probeWebGL } from '../lib/webgl';

export type RobotLifecycleState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'responding'
  | 'executing'
  | 'success'
  | 'error';

export interface OrventraHumanoid3DProps {
  /** Accent mode index (0-4) to smoothly shift optic/core hue and focus poise */
  focusIndex?: number;
  /** External activation trigger (increment to play poised activation pulse & gesture) */
  activationSignal?: number;
  /** Real Live Agent lifecycle state controlling eyes, lighting, head & arm behavior */
  state?: RobotLifecycleState;
  /** Visual framing preset */
  variant?: 'hero' | 'showcase' | 'compact';
  /** Subtle hovered lighting boost when inside an interactive showcase container */
  containerHovered?: boolean;
  className?: string;
}

const FOCUS_THEMES = [
  { optic: 0x22e6ff, secondary: 0x3b82f6, rim: 0x7c6bff, yaw: 0.0 },
  { optic: 0x38bdf8, secondary: 0x22d3ee, rim: 0x6366f1, yaw: 0.14 },
  { optic: 0xa78bfa, secondary: 0x22e6ff, rim: 0x3b82f6, yaw: -0.14 },
  { optic: 0x60a5fa, secondary: 0x22e6ff, rim: 0x818cf8, yaw: 0.12 },
  { optic: 0x2ee5a8, secondary: 0x22e6ff, rim: 0x60a5fa, yaw: -0.1 },
];



/** Creates a brushed dark-titanium metallic texture for mechanical joints and chassis plates. */
function createBrushedTitaniumTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const v = 118 + Math.floor(Math.sin(y * 0.42) * 16 + Math.cos(y * 1.7) * 10);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 1);
    }
    for (let i = 0; i < 360; i++) {
      const x = (i * 53) % size;
      const y = (i * 37) % size;
      const w = 24 + ((i * 19) % 110);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(10,16,28,0.07)';
      ctx.fillRect(x, y, w, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

/** Creates a crisp chamfered hexagonal core shape matching the Orventra logo mark. */
function createHexShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/** Creates a hollow hexagonal frame shape for the chest intelligence core housing. */
function createHollowHexShape(outerR: number, innerR: number): THREE.Shape {
  const outer = createHexShape(outerR);
  const hole = new THREE.Path();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const x = Math.cos(angle) * innerR;
    const y = Math.sin(angle) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  outer.holes.push(hole);
  return outer;
}

/** Creates a beveled trapezoidal chest/armor plate silhouette. */
function createArmorPlateShape(topW: number, botW: number, height: number, chamfer = 0.08): THREE.Shape {
  const s = new THREE.Shape();
  const ht = topW * 0.5;
  const hb = botW * 0.5;
  const hh = height * 0.5;
  s.moveTo(-hb + chamfer, -hh);
  s.lineTo(hb - chamfer, -hh);
  s.lineTo(hb, -hh + chamfer);
  s.lineTo(ht, hh - chamfer);
  s.lineTo(ht - chamfer, hh);
  s.lineTo(-ht + chamfer, hh);
  s.lineTo(-ht, hh - chamfer);
  s.lineTo(-hb, -hh + chamfer);
  s.closePath();
  return s;
}

/** Creates a crisp diamond/hex micro particle sprite. */
function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(220,248,255,0.65)');
    grad.addColorStop(1, 'rgba(34,230,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function OrventraHumanoid3D({
  focusIndex = 0,
  activationSignal = 0,
  state = 'idle',
  variant = 'hero',
  containerHovered = false,
  className = '',
}: OrventraHumanoid3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const focusRef = useRef<number>(focusIndex);
  const stateRef = useRef<RobotLifecycleState>(state);
  const hoverRef = useRef<boolean>(containerHovered);
  const activationStartRef = useRef<number>(-99);
  const lastSignalRef = useRef<number>(activationSignal);

  useEffect(() => {
    focusRef.current = focusIndex;
  }, [focusIndex]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    hoverRef.current = containerHovered;
  }, [containerHovered]);

  useEffect(() => {
    if (activationSignal !== lastSignalRef.current) {
      lastSignalRef.current = activationSignal;
      activationStartRef.current = performance.now() * 0.001;
    }
  }, [activationSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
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
    renderer.toneMappingExposure = 1.24;
    renderer.shadowMap.enabled = false;

    const initW = Math.max(container.clientWidth, variant === 'compact' ? 140 : 260);
    const initH = Math.max(container.clientHeight, variant === 'compact' ? 150 : 320);
    const isMobile = window.innerWidth < 768;
    const maxDpr = isSoftwareGl ? 1 : isMobile ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(initW, initH, false);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    // Procedural studio reflections via RoomEnvironment for realistic titanium & glass highlights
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

    const camera = new THREE.PerspectiveCamera(variant === 'compact' ? 29 : 31, initW / initH, 0.1, 60);
    const baseCamZ =
      variant === 'compact'
        ? 4.65
        : variant === 'showcase'
          ? isMobile
            ? 7.9
            : 6.7
          : isMobile
            ? 8.1
            : 6.9;
    camera.position.set(variant === 'compact' ? 0 : 0.35, variant === 'compact' ? 1.2 : 0.68, baseCamZ);
    camera.lookAt(0, variant === 'compact' ? 1.08 : 0.25, 0);

    // Track disposables cleanly
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };

    const brushedTex = createBrushedTitaniumTexture();
    const glowSpriteTex = createGlowSpriteTexture();
    textures.push(brushedTex, glowSpriteTex);

    // ---- Theme-Matched Studio Lighting Rig ----
    const hemiLight = new THREE.HemisphereLight(0x88ebff, 0x0b0d1d, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xeef8ff, 2.5);
    keyLight.position.set(4.5, 5.2, 5.0);
    scene.add(keyLight);

    const cyanRimLight = new THREE.DirectionalLight(0x22e6ff, 2.65);
    cyanRimLight.position.set(-4.8, 2.6, -2.5);
    scene.add(cyanRimLight);

    const violetBackLight = new THREE.DirectionalLight(0x7c6bff, 2.0);
    violetBackLight.position.set(4.2, 0.8, -4.4);
    scene.add(violetBackLight);

    const chestPoint = new THREE.PointLight(0x22e6ff, 7.5, 8, 1.6);
    chestPoint.position.set(0, 0.22, 1.05);
    scene.add(chestPoint);

    const opticPoint = new THREE.PointLight(0x22e6ff, 4.2, 5, 1.8);
    opticPoint.position.set(0, 1.56, 0.85);
    scene.add(opticPoint);

    const sweepLight = new THREE.PointLight(0x7c6bff, 6.5, 12, 1.6);
    sweepLight.position.set(2.4, 2.2, 2.5);
    scene.add(sweepLight);

    // ---- Physically-Based Materials (ORVENTRA AI Obsidian / Pearl Titanium / Cyan / Violet) ----
    const obsidianArmorMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e1627,
      metalness: 0.9,
      roughness: 0.28,
      roughnessMap: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.01,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.45,
    });

    const pearlAlloyMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbe7f6,
      metalness: 0.93,
      roughness: 0.18,
      roughnessMap: brushedTex,
      clearcoat: 0.92,
      clearcoatRoughness: 0.09,
      envMapIntensity: 1.55,
    });

    const jointCarbonMat = new THREE.MeshPhysicalMaterial({
      color: 0x182131,
      metalness: 0.72,
      roughness: 0.52,
      envMapIntensity: 0.95,
    });

    const chromeAccentMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f7ff,
      metalness: 0.98,
      roughness: 0.09,
      envMapIntensity: 1.75,
    });

    const visorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x050d1e,
      metalness: 0.12,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.74,
      transparent: true,
      opacity: isSoftwareGl ? 0.78 : 0.95,
      ior: 1.52,
      thickness: 0.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.65,
    });

    const opticGlowMat = new THREE.MeshStandardMaterial({
      color: 0xc2f9ff,
      emissive: new THREE.Color(0x22e6ff),
      emissiveIntensity: 2.6,
      roughness: 0.15,
      metalness: 0.1,
    });

    const violetGlowMat = new THREE.MeshStandardMaterial({
      color: 0xc9beff,
      emissive: new THREE.Color(0x7c6bff),
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.2,
    });

    const cyanEdgeMat = new THREE.LineBasicMaterial({
      color: 0x22e6ff,
      transparent: true,
      opacity: 0.34,
    });

    const haloRingMat = new THREE.MeshBasicMaterial({
      color: 0x22e6ff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });

    materials.push(
      obsidianArmorMat,
      pearlAlloyMat,
      jointCarbonMat,
      chromeAccentMat,
      visorGlassMat,
      opticGlowMat,
      violetGlowMat,
      cyanEdgeMat,
      haloRingMat,
    );

    // ---- Build Original Articulated Humanoid Hierarchy ----
    const root = new THREE.Group();
    root.position.set(0, -0.35, 0);
    scene.add(root);

    // Pelvis / Lower Base Anchor (fades cleanly below torso silhouette)
    const pelvisGroup = new THREE.Group();
    pelvisGroup.position.set(0, -0.82, 0);
    root.add(pelvisGroup);

    const waistColumn = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.26, 0.44, 10)),
      jointCarbonMat,
    );
    pelvisGroup.add(waistColumn);

    // Exposed hydraulic abdominal struts (4 angled metallic pistons)
    const pistonGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.56, 8));
    const pistonOffsets = [
      [-0.24, 0.18, 0.16, 0.16],
      [0.24, 0.18, 0.16, -0.16],
      [-0.22, 0.18, -0.15, 0.12],
      [0.22, 0.18, -0.15, -0.12],
    ];
    pistonOffsets.forEach(([px, py, pz, rz]) => {
      const piston = new THREE.Mesh(pistonGeo, chromeAccentMat);
      piston.position.set(px, py, pz);
      piston.rotation.z = rz;
      pelvisGroup.add(piston);
    });

    // Subtle hexagonal holographic projection plinth below waist
    const plinthHex = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.62, 0.65, 6)),
      haloRingMat,
    );
    plinthHex.rotation.x = -Math.PI * 0.5;
    plinthHex.position.set(0, -0.25, 0);
    pelvisGroup.add(plinthHex);

    // Torso pivot (breathes & gently twists toward cursor)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, -0.42, 0);
    root.add(torsoGroup);

    // Inner Mechanical Spine Core
    const spineGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.28, 1.05, 8));
    const spine = new THREE.Mesh(spineGeo, jointCarbonMat);
    spine.position.set(0, 0.52, -0.02);
    torsoGroup.add(spine);

    // Sculpted Upper Chest Chassis (beveled obsidian inner shell)
    const chestBackGeo = trackGeo(
      new THREE.ExtrudeGeometry(createArmorPlateShape(1.22, 0.72, 0.92, 0.14), {
        depth: 0.42,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.055,
        bevelThickness: 0.055,
      }),
    );
    chestBackGeo.center();
    const chestBack = new THREE.Mesh(chestBackGeo, obsidianArmorMat);
    chestBack.position.set(0, 0.84, -0.04);
    torsoGroup.add(chestBack);

    // Sculpted Front Pearl-Alloy Sternum Plates (left & right split wings)
    const pectoralShapeL = new THREE.Shape();
    pectoralShapeL.moveTo(-0.08, -0.18);
    pectoralShapeL.lineTo(-0.56, -0.02);
    pectoralShapeL.lineTo(-0.66, 0.28);
    pectoralShapeL.lineTo(-0.22, 0.4);
    pectoralShapeL.lineTo(-0.06, 0.2);
    pectoralShapeL.closePath();

    const pecGeoL = trackGeo(
      new THREE.ExtrudeGeometry(pectoralShapeL, {
        depth: 0.11,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.028,
        bevelThickness: 0.028,
      }),
    );
    const pecLeft = new THREE.Mesh(pecGeoL, pearlAlloyMat);
    pecLeft.position.set(-0.02, 0.86, 0.22);
    pecLeft.rotation.y = 0.2;
    torsoGroup.add(pecLeft);

    const pecRight = new THREE.Mesh(pecGeoL, pearlAlloyMat);
    pecRight.scale.x = -1;
    pecRight.position.set(0.02, 0.86, 0.22);
    pecRight.rotation.y = -0.2;
    torsoGroup.add(pecRight);

    // Abdominal segmented armor ribs (3 clean chevrons)
    for (let i = 0; i < 3; i++) {
      const w = 0.56 - i * 0.07;
      const ribGeo = trackGeo(
        new THREE.ExtrudeGeometry(createArmorPlateShape(w, w - 0.12, 0.14, 0.03), {
          depth: 0.14,
          bevelEnabled: true,
          bevelSegments: 1,
          bevelSize: 0.018,
          bevelThickness: 0.018,
        }),
      );
      ribGeo.center();
      const rib = new THREE.Mesh(ribGeo, i % 2 === 0 ? pearlAlloyMat : obsidianArmorMat);
      rib.position.set(0, 0.36 - i * 0.17, 0.24 - i * 0.025);
      rib.rotation.x = 0.12;
      torsoGroup.add(rib);
    }

    // Glowing Collar / Clavicle Energy Conduits
    const conduitGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.028, 0.028));
    const conduitL = new THREE.Mesh(conduitGeo, violetGlowMat);
    conduitL.position.set(-0.34, 1.24, 0.2);
    conduitL.rotation.z = 0.34;
    conduitL.rotation.y = 0.24;
    torsoGroup.add(conduitL);

    const conduitR = new THREE.Mesh(conduitGeo, violetGlowMat);
    conduitR.position.set(0.34, 1.24, 0.2);
    conduitR.rotation.z = -0.34;
    conduitR.rotation.y = -0.24;
    torsoGroup.add(conduitR);

    // High-Collar Aerodynamic Neck Shroud
    const collarGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.5, 0.22, 8, 1, true));
    const collar = new THREE.Mesh(collarGeo, obsidianArmorMat);
    collar.position.set(0, 1.32, -0.02);
    torsoGroup.add(collar);

    // ---- Signature Orventra Hexagonal Chest Intelligence Core ----
    const chestCoreGroup = new THREE.Group();
    chestCoreGroup.position.set(0, 0.88, 0.34);
    torsoGroup.add(chestCoreGroup);

    const outerHexFrameGeo = trackGeo(
      new THREE.ExtrudeGeometry(createHollowHexShape(0.24, 0.18), {
        depth: 0.06,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.012,
        bevelThickness: 0.012,
      }),
    );
    outerHexFrameGeo.center();
    const outerHexFrame = new THREE.Mesh(outerHexFrameGeo, chromeAccentMat);
    chestCoreGroup.add(outerHexFrame);

    const innerHexBezel = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.11, 0.155, 6)),
      opticGlowMat,
    );
    innerHexBezel.position.z = 0.04;
    innerHexBezel.rotation.z = Math.PI / 6;
    chestCoreGroup.add(innerHexBezel);

    const coreNucleus = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.085, 1)),
      opticGlowMat,
    );
    coreNucleus.position.z = 0.035;
    chestCoreGroup.add(coreNucleus);

    const corePulseRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.25, 0.285, 6)),
      haloRingMat,
    );
    corePulseRing.position.z = 0.045;
    chestCoreGroup.add(corePulseRing);

    // Subtle dorsal cooling wing fins (visible from slight parallax turns)
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.45, 0.28);
    finShape.lineTo(0.32, 0.72);
    finShape.lineTo(0, 0.42);
    finShape.closePath();
    const finGeo = trackGeo(
      new THREE.ExtrudeGeometry(finShape, {
        depth: 0.06,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.012,
        bevelThickness: 0.012,
      }),
    );
    const dorsalFinL = new THREE.Mesh(finGeo, obsidianArmorMat);
    dorsalFinL.position.set(-0.42, 0.92, -0.34);
    dorsalFinL.rotation.y = -2.45;
    dorsalFinL.rotation.z = -0.15;
    torsoGroup.add(dorsalFinL);

    const dorsalFinR = new THREE.Mesh(finGeo, obsidianArmorMat);
    dorsalFinR.scale.x = -1;
    dorsalFinR.position.set(0.42, 0.92, -0.34);
    dorsalFinR.rotation.y = 2.45;
    dorsalFinR.rotation.z = 0.15;
    torsoGroup.add(dorsalFinR);

    // ---- Articulated Neck & Pistons ----
    const neckGroup = new THREE.Group();
    neckGroup.position.set(0, 1.38, -0.02);
    torsoGroup.add(neckGroup);

    const neckCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.145, 0.18, 0.44, 12)),
      jointCarbonMat,
    );
    neckCore.position.y = 0.16;
    neckGroup.add(neckCore);

    // 2 articulated neck actuator rings
    const neckRingGeo = trackGeo(new THREE.TorusGeometry(0.17, 0.022, 8, 24));
    const neckRing1 = new THREE.Mesh(neckRingGeo, chromeAccentMat);
    neckRing1.rotation.x = Math.PI * 0.5;
    neckRing1.position.y = 0.08;
    neckGroup.add(neckRing1);

    const neckRing2 = new THREE.Mesh(neckRingGeo, obsidianArmorMat);
    neckRing2.rotation.x = Math.PI * 0.5;
    neckRing2.position.y = 0.22;
    neckGroup.add(neckRing2);

    const neckPistonGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8));
    [-0.16, 0.16].forEach((nx) => {
      const np = new THREE.Mesh(neckPistonGeo, chromeAccentMat);
      np.position.set(nx, 0.16, 0.06);
      np.rotation.z = nx > 0 ? 0.16 : -0.16;
      neckGroup.add(np);
    });

    // ---- Original Sculpted Humanoid Head & Glass Optic Visor ----
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.44, 0.03);
    neckGroup.add(headGroup);

    // Inner Cranium Chassis (sleek tapered helmet silhouette)
    const craniumGeo = trackGeo(new THREE.SphereGeometry(0.37, 28, 22));
    craniumGeo.scale(0.84, 1.06, 0.96);
    const cranium = new THREE.Mesh(craniumGeo, pearlAlloyMat);
    cranium.position.set(0, 0.14, -0.02);
    headGroup.add(cranium);

    // Swept Obsidian Crown Crest (gives unmistakable futuristic identity)
    const crestGeo = trackGeo(
      new THREE.ExtrudeGeometry(createArmorPlateShape(0.18, 0.34, 0.62, 0.05), {
        depth: 0.14,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.022,
        bevelThickness: 0.022,
      }),
    );
    crestGeo.center();
    const crest = new THREE.Mesh(crestGeo, obsidianArmorMat);
    crest.position.set(0, 0.42, -0.05);
    crest.rotation.x = Math.PI * 0.46;
    headGroup.add(crest);

    // Fine glowing crown hairline strip
    const crownStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.022, 0.44)),
      opticGlowMat,
    );
    crownStrip.position.set(0, 0.515, -0.02);
    headGroup.add(crownStrip);

    // Tapered Jaw / Chin Armor Plate
    const jawGeo = trackGeo(
      new THREE.ExtrudeGeometry(createArmorPlateShape(0.42, 0.24, 0.26, 0.05), {
        depth: 0.22,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.024,
        bevelThickness: 0.024,
      }),
    );
    jawGeo.center();
    const jaw = new THREE.Mesh(jawGeo, obsidianArmorMat);
    jaw.position.set(0, -0.1, 0.16);
    jaw.rotation.x = -0.22;
    headGroup.add(jaw);

    // Glossy Smoked Optical Glass Visor (curves cleanly across face)
    const visorGeo = trackGeo(
      new THREE.CylinderGeometry(0.325, 0.285, 0.34, 28, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    );
    const visor = new THREE.Mesh(visorGeo, visorGlassMat);
    visor.position.set(0, 0.14, 0.085);
    visor.scale.set(0.95, 1.0, 0.92);
    headGroup.add(visor);

    // Glowing Optic Eye Array (2 sleek winged digital eyes + independent 3D tracking pupils)
    const opticGroup = new THREE.Group();
    opticGroup.position.set(0, 0.145, 0.335);
    headGroup.add(opticGroup);

    const eyeGeo = trackGeo(new THREE.BoxGeometry(0.125, 0.044, 0.02));
    const eyeSocketMat = new THREE.MeshBasicMaterial({ color: 0x031121 });
    materials.push(eyeSocketMat);

    const eyeSocketL = new THREE.Mesh(eyeGeo, eyeSocketMat);
    eyeSocketL.position.set(-0.105, 0.008, 0.004);
    eyeSocketL.rotation.z = 0.08;
    eyeSocketL.rotation.y = -0.22;
    opticGroup.add(eyeSocketL);

    const eyeSocketR = new THREE.Mesh(eyeGeo, eyeSocketMat);
    eyeSocketR.position.set(0.105, 0.008, 0.004);
    eyeSocketR.rotation.z = -0.08;
    eyeSocketR.rotation.y = 0.22;
    opticGroup.add(eyeSocketR);

    const pupilGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.026, 0.022));
    const pupilLeft = new THREE.Mesh(pupilGeo, opticGlowMat);
    pupilLeft.position.set(-0.105, 0.008, 0.016);
    pupilLeft.rotation.z = 0.08;
    pupilLeft.rotation.y = -0.22;
    opticGroup.add(pupilLeft);

    const pupilRight = new THREE.Mesh(pupilGeo, opticGlowMat);
    pupilRight.position.set(0.105, 0.008, 0.016);
    pupilRight.rotation.z = -0.08;
    pupilRight.rotation.y = 0.22;
    opticGroup.add(pupilRight);

    const centerSensor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.014, 0.018)),
      opticGlowMat,
    );
    centerSensor.position.set(0, 0.01, 0.026);
    opticGroup.add(centerSensor);

    // Side Audio/Telemetry Ear Pods (layered machined titanium cylinders + cyan ring)
    const podGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.12, 0.085, 16));
    const podRingGeo = trackGeo(new THREE.TorusGeometry(0.078, 0.011, 8, 20));
    [-1, 1].forEach((side) => {
      const pod = new THREE.Mesh(podGeo, obsidianArmorMat);
      pod.rotation.z = Math.PI * 0.5;
      pod.position.set(side * 0.325, 0.13, -0.02);
      headGroup.add(pod);

      const podRing = new THREE.Mesh(podRingGeo, opticGlowMat);
      podRing.rotation.y = Math.PI * 0.5;
      podRing.position.set(side * 0.37, 0.13, -0.02);
      headGroup.add(podRing);
    });

    // Subtle crisp bevel wireframe highlight on main torso
    const chestEdges = trackGeo(new THREE.EdgesGeometry(chestBackGeo, 34));
    const chestLine = new THREE.LineSegments(chestEdges, cyanEdgeMat);
    chestLine.position.copy(chestBack.position);
    chestLine.scale.setScalar(1.004);
    torsoGroup.add(chestLine);

    // ---- Helper to Build Articulated Left & Right Arms with Sculpted Hands ----
    function buildArm(side: -1 | 1) {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.82, 1.14, -0.02);
      torsoGroup.add(shoulderPivot);

      // Ball-socket dark carbon mechanical joint
      const socket = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.2, 18, 14)),
        jointCarbonMat,
      );
      shoulderPivot.add(socket);

      // Swept layered pauldron shoulder armor
      const pauldronGeo = trackGeo(
        new THREE.ExtrudeGeometry(createArmorPlateShape(0.42, 0.3, 0.36, 0.065), {
          depth: 0.24,
          bevelEnabled: true,
          bevelSegments: 2,
          bevelSize: 0.028,
          bevelThickness: 0.028,
        }),
      );
      pauldronGeo.center();
      const pauldron = new THREE.Mesh(pauldronGeo, pearlAlloyMat);
      pauldron.position.set(side * 0.09, 0.11, 0);
      pauldron.rotation.z = side * -0.45;
      pauldron.rotation.y = side * 0.22;
      shoulderPivot.add(pauldron);

      // Glowing pauldron trim stripe
      const pStripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.026, 0.24, 0.026)),
        opticGlowMat,
      );
      pStripe.position.set(side * 0.2, 0.13, 0.135);
      pStripe.rotation.z = side * -0.45;
      shoulderPivot.add(pStripe);

      // Upper arm sleek strut + shell
      const upperArm = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.115, 0.095, 0.62, 12)),
        obsidianArmorMat,
      );
      upperArm.position.set(side * 0.05, -0.34, 0);
      upperArm.rotation.z = side * 0.08;
      shoulderPivot.add(upperArm);

      // Elbow joint pivot
      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(side * 0.08, -0.68, 0.02);
      shoulderPivot.add(elbowPivot);

      const elbowJoint = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.105, 14, 12)),
        chromeAccentMat,
      );
      elbowPivot.add(elbowJoint);

      // Sculpted tapered forearm armor
      const forearm = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.11, 0.075, 0.62, 10)),
        pearlAlloyMat,
      );
      forearm.position.set(0, -0.34, 0.02);
      elbowPivot.add(forearm);

      const wristRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.078, 0.014, 8, 18)),
        opticGlowMat,
      );
      wristRing.rotation.x = Math.PI * 0.5;
      wristRing.position.set(0, -0.63, 0.02);
      elbowPivot.add(wristRing);

      // Articulated Hand & Sculpted Minimalist Fingers
      const handGroup = new THREE.Group();
      handGroup.position.set(0, -0.72, 0.02);
      elbowPivot.add(handGroup);

      const palm = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.115, 0.14, 0.048)),
        obsidianArmorMat,
      );
      handGroup.add(palm);

      // 4 graceful articulated fingers
      const fingerGeo = trackGeo(new THREE.BoxGeometry(0.02, 0.11, 0.022));
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(fingerGeo, pearlAlloyMat);
        finger.position.set(-0.04 + f * 0.026, -0.11, 0.012);
        finger.rotation.x = -0.22 - (f === 0 || f === 3 ? 0.08 : 0);
        handGroup.add(finger);
      }

      // Opposable thumb
      const thumb = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.024, 0.085, 0.024)),
        pearlAlloyMat,
      );
      thumb.position.set(side * -0.068, -0.03, 0.026);
      thumb.rotation.z = side * 0.52;
      thumb.rotation.x = -0.28;
      handGroup.add(thumb);

      return { shoulderPivot, elbowPivot, handGroup };
    }

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Subtle floating orbital intelligence sparks around the humanoid
    const sparkCount = isMobile ? 42 : 72;
    const sPos = new Float32Array(sparkCount * 3);
    const sBase = new Float32Array(sparkCount * 3);
    const sCols = new Float32Array(sparkCount * 3);
    const colCyan = new THREE.Color(0x22e6ff);
    const colViolet = new THREE.Color(0x8b7bff);
    const colWhite = new THREE.Color(0xeaf6ff);

    for (let i = 0; i < sparkCount; i++) {
      const a = (i / sparkCount) * Math.PI * 2 + Math.sin(i * 3.17) * 0.5;
      const r = 1.38 + ((i * 19) % 10) * 0.14;
      const y = ((i * 37) % 100) * 0.036 - 1.35;
      const i3 = i * 3;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r * 0.7;
      sPos[i3] = x;
      sPos[i3 + 1] = y;
      sPos[i3 + 2] = z;
      sBase[i3] = x;
      sBase[i3 + 1] = y;
      sBase[i3 + 2] = z;
      const c = i % 3 === 0 ? colCyan : i % 3 === 1 ? colViolet : colWhite;
      sCols[i3] = c.r;
      sCols[i3 + 1] = c.g;
      sCols[i3 + 2] = c.b;
    }

    const sparkGeo = trackGeo(new THREE.BufferGeometry());
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(sCols, 3));

    const sparkMat = new THREE.PointsMaterial({
      size: isMobile ? 0.095 : 0.11,
      map: glowSpriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    materials.push(sparkMat);
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    root.add(sparks);

    // Subtle floating technical collar halo arcs (thin partial energy arcs behind shoulders)
    const backArcGeo = trackGeo(new THREE.TorusGeometry(1.42, 0.012, 8, 64, Math.PI * 1.18));
    const backArc = new THREE.Mesh(backArcGeo, haloRingMat);
    backArc.position.set(0, 0.72, -0.78);
    backArc.rotation.z = Math.PI * -0.08;
    root.add(backArc);

    // ---- Pointer & Scroll State (zero allocations in RAF) ----
    const pointerTarget = { x: 0, y: 0 };
    const pointerCur = { x: 0, y: 0 };
    let scrollTarget = 0;
    let scrollCur = 0;
    let focusYaw = 0;
    let hoverBoost = 0;

    const targetOpticCol = new THREE.Color();
    const targetRimCol = new THREE.Color();
    const lookTarget = new THREE.Vector3(0, variant === 'compact' ? 1.08 : 0.34, 0);

    const onPointerMove = (e: PointerEvent) => {
      pointerTarget.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      pointerTarget.y = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
    };

    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      pointerTarget.x = Math.max(-1, Math.min(1, (t.clientX / window.innerWidth) * 2 - 1));
      pointerTarget.y = Math.max(-1, Math.min(1, (t.clientY / window.innerHeight) * 2 - 1));
    };

    const onPointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };

    const onScroll = () => {
      const h = Math.max(window.innerHeight, 640);
      scrollTarget = Math.max(0, Math.min(1, window.scrollY / h));
    };
    onScroll();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('scroll', onScroll, { passive: true });

    let elapsed = 0.6;
    let lastNow = performance.now();
    let rafId = 0;
    let softTimer = 0;
    let isVisible = true;
    let isPageVisible = !document.hidden;
    let disposed = false;

    const renderFrame = (dt: number, animate: boolean) => {
      const safeDt = Math.min(dt, 0.05);
      if (animate) elapsed += safeDt;

      const lifecycle = stateRef.current;

      // Activation pulse envelope (0..1 over ~2.4 seconds after CTA click/trigger)
      const nowSec = performance.now() * 0.001;
      const actElapsed = nowSec - activationStartRef.current;
      const actRaw = actElapsed >= 0 && actElapsed < 2.6 ? actElapsed / 2.6 : 0;
      const actPulse = actRaw > 0 ? Math.sin(actRaw * Math.PI) * (1 - actRaw * 0.25) : 0;

      // Damped cursor & scroll tracking
      pointerCur.x = THREE.MathUtils.damp(pointerCur.x, pointerTarget.x, 4.4, safeDt);
      pointerCur.y = THREE.MathUtils.damp(pointerCur.y, pointerTarget.y, 4.4, safeDt);
      scrollCur = THREE.MathUtils.damp(scrollCur, scrollTarget, 3.8, safeDt);
      hoverBoost = THREE.MathUtils.damp(hoverBoost, hoverRef.current ? 1 : 0, 4.5, safeDt);

      // Lifecycle-driven optic & neural accent palette
      const theme = FOCUS_THEMES[focusRef.current % FOCUS_THEMES.length] ?? FOCUS_THEMES[0];
      let targetOpticHex = theme.optic;
      let targetRimHex = theme.rim;
      let speedMult = 1;
      let glowMult = 1;
      let leanForward = 0;
      let headPitchOffset = 0;
      let headRollOffset = 0;
      let armLift = 0;
      let speakingMod = 0;

      if (lifecycle === 'listening') {
        targetOpticHex = 0x22e6ff;
        targetRimHex = 0x38bdf8;
        speedMult = 1.2;
        glowMult = 1.38;
        leanForward = 0.065;
        headPitchOffset = -0.05;
      } else if (lifecycle === 'thinking') {
        targetOpticHex = 0x9b87ff;
        targetRimHex = 0x22e6ff;
        speedMult = 2.6;
        glowMult = 1.55;
        headPitchOffset = -0.11;
        headRollOffset = Math.sin(elapsed * 1.8) * 0.065;
      } else if (lifecycle === 'responding') {
        targetOpticHex = 0x38bdf8;
        targetRimHex = 0x22e6ff;
        speedMult = 1.8;
        glowMult = 1.45;
        speakingMod = 0.5 + Math.sin(elapsed * 14.5) * 0.3 + Math.sin(elapsed * 7.2) * 0.2;
        armLift = 0.24 + Math.sin(elapsed * 3.1) * 0.08;
      } else if (lifecycle === 'executing') {
        targetOpticHex = 0x22e6ff;
        targetRimHex = 0x2ee5a8;
        speedMult = 3.2;
        glowMult = 1.85;
        leanForward = 0.04;
        armLift = 0.35;
      } else if (lifecycle === 'success') {
        targetOpticHex = 0x2ee5a8;
        targetRimHex = 0x22e6ff;
        speedMult = 1.4;
        glowMult = 1.7;
        headPitchOffset = Math.sin(elapsed * 5.2) * 0.06;
      } else if (lifecycle === 'error') {
        targetOpticHex = 0xfb7185;
        targetRimHex = 0x7c6bff;
        speedMult = 0.8;
        glowMult = 1.15 + Math.sin(elapsed * 18) * 0.3;
        headRollOffset = -0.08;
      }

      targetOpticCol.setHex(targetOpticHex);
      targetRimCol.setHex(targetRimHex);
      opticGlowMat.emissive.lerp(targetOpticCol, Math.min(1, safeDt * 5.5));
      cyanRimLight.color.lerp(targetOpticCol, Math.min(1, safeDt * 5));
      chestPoint.color.lerp(targetOpticCol, Math.min(1, safeDt * 5));
      opticPoint.color.lerp(targetOpticCol, Math.min(1, safeDt * 5));
      haloRingMat.color.lerp(targetOpticCol, Math.min(1, safeDt * 5));
      violetBackLight.color.lerp(targetRimCol, Math.min(1, safeDt * 4));
      focusYaw = THREE.MathUtils.damp(focusYaw, theme.yaw, 2.8, safeDt);

      // Natural idle breathing rhythm
      const breath = Math.sin(elapsed * (1.45 + (speedMult - 1) * 0.25));
      const microBreath = Math.sin(elapsed * 2.9 + 0.4) * 0.15;

      // Living floating poise of entire humanoid chassis
      root.position.y =
        -0.36 +
        breath * 0.045 +
        actPulse * 0.09 +
        (variant === 'hero' ? scrollCur * 0.18 : 0);
      root.rotation.y =
        focusYaw +
        pointerCur.x * 0.14 +
        Math.sin(elapsed * 0.36) * 0.04 +
        (variant === 'hero' ? scrollCur * -0.18 : 0);

      // Torso breathing expansion & subtle counter-sway
      torsoGroup.position.y = -0.42 + breath * 0.028 + actPulse * 0.04;
      torsoGroup.rotation.x = 0.03 + breath * -0.02 + pointerCur.y * 0.055 - actPulse * 0.06 + leanForward;
      torsoGroup.rotation.y = pointerCur.x * 0.18 + Math.cos(elapsed * 0.42) * 0.032;
      torsoGroup.rotation.z = Math.sin(elapsed * 0.28) * 0.016;

      // Expressive head & independent eye-pupil tracking
      headGroup.rotation.y = THREE.MathUtils.clamp(
        pointerCur.x * 0.44 + Math.sin(elapsed * 0.58) * 0.055,
        -0.56,
        0.56,
      );
      headGroup.rotation.x = THREE.MathUtils.clamp(
        pointerCur.y * 0.24 - 0.04 + Math.cos(elapsed * 0.72) * 0.035 - actPulse * 0.09 + headPitchOffset,
        -0.38,
        0.34,
      );
      headGroup.rotation.z =
        Math.sin(elapsed * 0.41) * 0.032 - pointerCur.x * 0.075 + headRollOffset;

      // Subtle speaking jaw modulation when responding
      jaw.position.y = -0.1 - speakingMod * 0.022;

      // Independent 3D glowing eye pupils smoothly tracking cursor inside visor sockets
      const eyeOffsetX = THREE.MathUtils.clamp(pointerCur.x * 0.026, -0.028, 0.028);
      const eyeOffsetY = THREE.MathUtils.clamp(-pointerCur.y * 0.012, -0.012, 0.012);
      pupilLeft.position.set(-0.105 + eyeOffsetX, 0.008 + eyeOffsetY, 0.016);
      pupilRight.position.set(0.105 + eyeOffsetX, 0.008 + eyeOffsetY, 0.016);
      const eyeScaleY = lifecycle === 'thinking' ? 0.72 : lifecycle === 'responding' ? 0.92 + speakingMod * 0.26 : 1;
      pupilLeft.scale.y = eyeScaleY;
      pupilRight.scale.y = eyeScaleY;

      // Subtle mechanical arm poise & breathing lift
      leftArm.shoulderPivot.rotation.z = -0.16 - breath * 0.035 - actPulse * 0.12 - armLift * 0.18;
      leftArm.shoulderPivot.rotation.x = 0.08 + Math.sin(elapsed * 0.7 + 1.1) * 0.055;
      leftArm.elbowPivot.rotation.x = -0.42 - Math.cos(elapsed * 0.65) * 0.07 - actPulse * 0.14;
      leftArm.handGroup.rotation.z = Math.sin(elapsed * 0.9) * 0.05;

      // Right arm performs poised activation/conversational gesture
      const rightLift = Math.max(actPulse, armLift);
      rightArm.shoulderPivot.rotation.z = 0.16 + breath * 0.035 + rightLift * 0.34;
      rightArm.shoulderPivot.rotation.x = 0.06 + Math.cos(elapsed * 0.66) * 0.055 - rightLift * 0.56;
      rightArm.elbowPivot.rotation.x = -0.48 - Math.sin(elapsed * 0.62) * 0.07 - rightLift * 0.58;
      rightArm.handGroup.rotation.x = -rightLift * 0.22;
      rightArm.handGroup.rotation.z = -Math.sin(elapsed * 0.85 + 0.6) * 0.05;

      // Orventra chest intelligence core spin & energetic pulse
      coreNucleus.rotation.y = elapsed * (0.95 * speedMult + actPulse * 2.2 + hoverBoost * 0.5);
      coreNucleus.rotation.x = elapsed * 0.55 * speedMult;
      innerHexBezel.rotation.z = Math.PI / 6 + Math.sin(elapsed * 0.5 * speedMult) * 0.2 + actPulse * 0.65;
      const coreScale = 1 + breath * 0.06 + actPulse * 0.22 + hoverBoost * 0.08 + speakingMod * 0.06;
      corePulseRing.scale.setScalar(coreScale);
      haloRingMat.opacity = Math.min(0.95, (0.34 + microBreath * 0.12 + actPulse * 0.42 + hoverBoost * 0.14) * glowMult);

      const glowStrength = (2.35 + breath * 0.32 + actPulse * 2.0 + hoverBoost * 0.6 + speakingMod * 0.5) * glowMult;
      opticGlowMat.emissiveIntensity = glowStrength;
      chestPoint.intensity = (6.8 + breath * 1.4 + actPulse * 8.0 + hoverBoost * 2.2) * glowMult;
      opticPoint.intensity = (3.8 + breath * 0.7 + actPulse * 4.2 + hoverBoost * 1.1) * glowMult;

      // Drifting ambient telemetry sweep light & faint shoulder halo arc
      sweepLight.position.x = Math.cos(elapsed * 0.45 * speedMult) * 2.9;
      sweepLight.position.y = 1.6 + Math.sin(elapsed * 0.38) * 1.1;
      backArc.rotation.z = Math.PI * -0.08 + Math.sin(elapsed * 0.28 * speedMult) * 0.14 + actPulse * 0.28;
      plinthHex.rotation.z = elapsed * 0.18 * speedMult;

      // Subtle floating light sparks
      if (animate) {
        const attr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < sparkCount; i++) {
          const i3 = i * 3;
          const phase = i * 0.63 + elapsed * 0.38 * speedMult;
          arr[i3] = sBase[i3] + Math.sin(phase) * 0.12;
          arr[i3 + 1] = sBase[i3 + 1] + Math.cos(phase * 0.85) * 0.16;
          arr[i3 + 2] = sBase[i3 + 2] + Math.sin(phase * 0.7) * 0.12;
        }
        attr.needsUpdate = true;
        sparks.rotation.y = elapsed * 0.08 * speedMult;
      }

      // Subtle parallax camera framing
      if (variant === 'compact') {
        camera.position.x = pointerCur.x * 0.22;
        camera.position.y = 1.2 - pointerCur.y * 0.12;
        camera.position.z = baseCamZ - (lifecycle === 'listening' ? 0.18 : 0);
      } else {
        camera.position.x = 0.28 + pointerCur.x * 0.35;
        camera.position.y = 0.66 - pointerCur.y * 0.22 + (variant === 'hero' ? scrollCur * 0.25 : 0);
        camera.position.z = baseCamZ + (variant === 'hero' ? scrollCur * 0.45 : 0) - hoverBoost * 0.25;
      }
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);
    };

    const scheduleNext = () => {
      if (disposed || prefersReducedMotion || !isVisible || !isPageVisible) return;
      if (isSoftwareGl) {
        softTimer = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 42);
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

    renderFrame(0.016, !prefersReducedMotion);
    if (!prefersReducedMotion) scheduleNext();

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 200);
        const h = Math.max(entry.contentRect.height, 260);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        const mobileNow = window.innerWidth < 768;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : mobileNow ? 1.5 : 2));
        renderer.setSize(w, h, false);
        if (prefersReducedMotion || !isVisible || !isPageVisible) {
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
          if (isVisible && isPageVisible && !prefersReducedMotion && !disposed) {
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

    const onVisibility = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible && isVisible && !prefersReducedMotion && !disposed) {
        lastNow = performance.now();
        scheduleNext();
      } else {
        cancelAnimationFrame(rafId);
        window.clearTimeout(softTimer);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(rafId);
      window.clearTimeout(softTimer);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(softTimer);
      resizeObserver.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', onScroll);
      canvas.removeEventListener('webglcontextlost', onContextLost);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget?.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [variant]);

  const heightClass =
    variant === 'compact'
      ? 'h-[158px]'
      : variant === 'showcase'
        ? 'h-[360px] sm:h-[420px] lg:h-[460px]'
        : 'h-[400px] sm:h-[470px] lg:h-[540px]';

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${heightClass} select-none pointer-events-none ${className}`}
      aria-label="ORVENTRA AI 3D humanoid intelligence assistant"
    />
  );
}
