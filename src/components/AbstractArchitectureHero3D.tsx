import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

interface AbstractArchitectureHero3DProps {
  /** Index of the active focus mode (0-4) to gently modulate lighting & poise */
  focusIndex?: number;
  className?: string;
}

interface FloatingElement {
  mesh: THREE.Object3D;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  baseScale: THREE.Vector3;
  explodeVec: THREE.Vector3;
  floatAmp: THREE.Vector3;
  floatFreq: THREE.Vector3;
  rotAmp: THREE.Vector3;
  rotFreq: THREE.Vector3;
  morphAmp: THREE.Vector3;
  morphFreq: number;
  phase: number;
}

interface RibbonSurface {
  geometry: THREE.PlaneGeometry;
  basePositions: Float32Array;
  mesh: THREE.Mesh;
  waveSpeed: number;
  waveAmp: number;
  twistAmt: number;
  archHeight: number;
  archSpan: number;
  phaseOffset: number;
  secondaryTilt: number;
}

const ROLE_PALETTES = [
  { gold: 0xf4d599, cyan: 0x22e6ff, accent: 0x38bdf8, tilt: 0.0 },
  { gold: 0xeed4a0, cyan: 0x16f2ff, accent: 0x22d3ee, tilt: 0.14 },
  { gold: 0xf7dca8, cyan: 0x62d9ff, accent: 0x8b9eff, tilt: -0.12 },
  { gold: 0xebd197, cyan: 0x32d4ff, accent: 0x60a5fa, tilt: 0.18 },
  { gold: 0xf6dfad, cyan: 0x35e8c8, accent: 0x34d399, tilt: -0.16 },
];

/** Detects software WebGL renderers via renderer string (not user agent). */
function probeSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    let isSoft = false;
    if (ext) {
      const info = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(info);
    }
    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) loseExt.loseContext();
    return isSoft;
  } catch {
    return false;
  }
}

/** Creates an architectural beveled chamfered rectangular profile (no rounded/circular corners). */
function createChamferedRectShape(width: number, height: number, chamfer: number): THREE.Shape {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const c = Math.min(chamfer, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.closePath();
  return shape;
}

/** Creates an angular architectural L-cantilever / stepped bracket silhouette. */
function createCantileverBracketShape(
  width: number,
  height: number,
  thickness: number,
  chamfer: number,
): THREE.Shape {
  const s = new THREE.Shape();
  const c = Math.min(chamfer, thickness * 0.35);
  s.moveTo(c, 0);
  s.lineTo(width - c, 0);
  s.lineTo(width, c);
  s.lineTo(width, thickness);
  s.lineTo(thickness, thickness);
  s.lineTo(thickness, height - c);
  s.lineTo(thickness - c, height);
  s.lineTo(0, height);
  s.lineTo(0, c);
  s.closePath();
  return s;
}

/** Creates a procedural architectural frame cutout (hollow rectangular monolith). */
function createHollowFrameShape(
  outerW: number,
  outerH: number,
  wall: number,
  chamfer: number,
): THREE.Shape {
  const outer = createChamferedRectShape(outerW, outerH, chamfer);
  const iw = outerW - wall * 2;
  const ih = outerH - wall * 2;
  const ihw = iw * 0.5;
  const ihh = ih * 0.5;
  const ic = Math.min(chamfer * 0.45, ihw * 0.25, ihh * 0.25);

  const hole = new THREE.Path();
  hole.moveTo(-ihw + ic, -ihh);
  hole.lineTo(ihw - ic, -ihh);
  hole.lineTo(ihw, -ihh + ic);
  hole.lineTo(ihw, ihh - ic);
  hole.lineTo(ihw - ic, ihh);
  hole.lineTo(-ihw + ic, ihh);
  hole.lineTo(-ihw, ihh - ic);
  hole.lineTo(-ihw, -ihh + ic);
  hole.closePath();
  outer.holes.push(hole);
  return outer;
}

/** Generates a procedural brushed linear metal texture for realistic anisotropic sheen. */
function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const shade = 112 + Math.floor(Math.sin(y * 0.47) * 18 + Math.cos(y * 1.93) * 14);
      const v = Math.max(85, Math.min(180, shade));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 1);
    }
    // Fine deterministic hairline streaks
    for (let i = 0; i < 420; i++) {
      const x = (i * 73) % size;
      const y = (i * 29) % size;
      const len = 30 + ((i * 19) % 140);
      const alpha = 0.05 + ((i * 13) % 10) * 0.01;
      ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(20,20,20,${alpha})`;
      ctx.fillRect(x, y, len, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

/** Generates a crisp fluted architectural glass ribbing bump map. */
function createFlutedGlassTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const ribs = 24;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = (x / w) * ribs * Math.PI * 2;
        const val = Math.floor(128 + Math.sin(u) * 62);
        const idx = (y * w + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  tex.needsUpdate = true;
  return tex;
}

/** Generates a crisp diamond/faceted particle sprite (avoiding round bokeh dots). */
function createDiamondParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const mid = size * 0.5;
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,1.0)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(mid, 6);
    ctx.lineTo(size - 10, mid);
    ctx.lineTo(mid, size - 6);
    ctx.lineTo(10, mid);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(mid, mid - 7);
    ctx.lineTo(mid + 6, mid);
    ctx.lineTo(mid, mid + 7);
    ctx.lineTo(mid - 6, mid);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Updates a sculpted liquid-metal ribbon geometry smoothly in place (zero allocations). */
function deformLiquidRibbon(ribbon: RibbonSurface, time: number, scrollFactor: number): void {
  const posAttr = ribbon.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const base = ribbon.basePositions;
  const count = posAttr.count;
  const t = time * ribbon.waveSpeed + ribbon.phaseOffset;
  const spanScale = 1 + scrollFactor * 0.14;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const bx = base[i3];
    const by = base[i3 + 1];

    // Normalized coordinates along ribbon length (-1..1) and width (-1..1)
    const u = bx / (ribbon.archSpan * 0.5);
    const v = by / 0.65;

    // Graceful S-curve architectural sweep with liquid harmonic ripple
    const curveY =
      Math.sin(u * 1.45 + t * 0.35) * ribbon.archHeight +
      Math.cos(u * 2.6 - t * 0.45) * (ribbon.waveAmp * 0.65);

    const curveZ =
      Math.cos(u * 1.2 + t * 0.28) * (ribbon.archHeight * 0.85) +
      Math.sin(u * 3.1 + v * 1.3 + t * 0.55) * ribbon.waveAmp;

    // Architectural ribbon twist along its longitudinal axis
    const twist = u * (ribbon.twistAmt + scrollFactor * 0.28) + Math.sin(t * 0.3 + u) * 0.18;
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    const taperedWidth = 1 - Math.pow(Math.abs(u), 2.4) * 0.42;
    const localY = by * taperedWidth;
    const localRipple = Math.sin(u * 4.2 - t * 0.9 + v * 1.7) * (ribbon.waveAmp * 0.28);

    const rx = bx * spanScale + localRipple * 0.25;
    const ry = curveY + localY * cosT + localRipple * 0.45;
    const rz = curveZ + localY * sinT + ribbon.secondaryTilt * u;

    arr[i3] = rx;
    arr[i3 + 1] = ry;
    arr[i3 + 2] = rz;
  }

  posAttr.needsUpdate = true;
  ribbon.geometry.computeVertexNormals();
}

export function AbstractArchitectureHero3D({
  focusIndex = 0,
  className = '',
}: AbstractArchitectureHero3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const focusRef = useRef<number>(focusIndex);

  useEffect(() => {
    focusRef.current = focusIndex;
  }, [focusIndex]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = probeSoftwareWebGL();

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
    renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = false;

    const initWidth = Math.max(container.clientWidth, 300);
    const initHeight = Math.max(container.clientHeight, 340);
    const isMobile = window.innerWidth < 768;
    const maxDpr = isSoftwareGl ? 1 : isMobile ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(initWidth, initHeight, false);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    // Procedural studio reflections via RoomEnvironment (essential for champagne gold & liquid metal)
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, initWidth / initHeight, 0.1, 60);
    const baseCamZ = isMobile ? 9.4 : 8.1;
    camera.position.set(1.2, 0.55, baseCamZ);
    camera.lookAt(0, 0.08, 0);

    // Keep track of disposable resources
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const brushedTex = createBrushedMetalTexture();
    const flutedTex = createFlutedGlassTexture();
    const diamondTex = createDiamondParticleTexture();
    textures.push(brushedTex, flutedTex, diamondTex);

    // ---- Architectural Lighting Rig: Champagne-Gold + Electric-Cyan ----
    const hemiLight = new THREE.HemisphereLight(0x88e8ff, 0x2a1f10, 0.95);
    scene.add(hemiLight);

    const keyGold = new THREE.DirectionalLight(0xf6d89c, 2.75);
    keyGold.position.set(6.5, 5.5, 5.2);
    scene.add(keyGold);

    const rimCyan = new THREE.DirectionalLight(0x22e6ff, 2.5);
    rimCyan.position.set(-6.2, 2.4, -3.5);
    scene.add(rimCyan);

    const fillLow = new THREE.DirectionalLight(0x7cc8ff, 0.85);
    fillLow.position.set(-2.5, -5.0, 4.0);
    scene.add(fillLow);

    // Moving accent point lights that cast shifting champagne & cyan reflections over metal bevels
    const sweepGoldLight = new THREE.PointLight(0xffdca0, 14, 18, 1.55);
    sweepGoldLight.position.set(2.8, 1.8, 3.2);
    scene.add(sweepGoldLight);

    const sweepCyanLight = new THREE.PointLight(0x22e6ff, 12, 18, 1.55);
    sweepCyanLight.position.set(-3.1, -1.0, 2.6);
    scene.add(sweepCyanLight);

    // Subtle softbox strip lights for razor-sharp gallery reflections (hardware GL only)
    let softboxGold: THREE.RectAreaLight | null = null;
    let softboxCyan: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softboxGold = new THREE.RectAreaLight(0xf5d69b, 3.6, 5.2, 1.1);
      softboxGold.position.set(4.5, 3.2, 2.5);
      softboxGold.lookAt(0, 0, 0);
      scene.add(softboxGold);

      softboxCyan = new THREE.RectAreaLight(0x22e6ff, 3.2, 4.4, 1.0);
      softboxCyan.position.set(-4.8, -0.8, 2.2);
      softboxCyan.lookAt(0, 0, 0);
      scene.add(softboxCyan);
    }

    // ---- Shared Physically-Based Architectural Materials ----
    const opticalGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff6ff,
      metalness: 0.04,
      roughness: isSoftwareGl ? 0.14 : 0.06,
      transmission: isSoftwareGl ? 0 : 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 0.96,
      ior: 1.54,
      thickness: 1.25,
      attenuationColor: new THREE.Color(0x1cbfff),
      attenuationDistance: 4.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.55,
      reflectivity: 0.92,
      side: THREE.DoubleSide,
    });

    const flutedGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xaee8ff,
      metalness: 0.08,
      roughness: isSoftwareGl ? 0.22 : 0.13,
      bumpMap: flutedTex,
      bumpScale: 0.045,
      transmission: isSoftwareGl ? 0 : 0.84,
      transparent: true,
      opacity: isSoftwareGl ? 0.3 : 0.92,
      ior: 1.58,
      thickness: 0.95,
      attenuationColor: new THREE.Color(0x22e6ff),
      attenuationDistance: 3.8,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
    });

    const smokedGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1628,
      metalness: 0.18,
      roughness: 0.24,
      transparent: true,
      opacity: 0.72,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.25,
    });

    const champagneGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6c88e,
      metalness: 0.96,
      roughness: 0.2,
      roughnessMap: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.012,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.5,
    });

    const deepGraphiteMat = new THREE.MeshPhysicalMaterial({
      color: 0x151e2f,
      metalness: 0.88,
      roughness: 0.44,
      roughnessMap: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.016,
      envMapIntensity: 1.05,
    });

    const satinTitaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0x9cb4cb,
      metalness: 0.92,
      roughness: 0.28,
      roughnessMap: brushedTex,
      envMapIntensity: 1.35,
    });

    const liquidGoldRibbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xf2d9a9,
      metalness: 0.98,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      iridescence: 0.55,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [180, 520],
      envMapIntensity: 1.65,
      side: THREE.DoubleSide,
    });

    const liquidCyanRibbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xa4ecff,
      metalness: 0.95,
      roughness: 0.11,
      clearcoat: 0.95,
      clearcoatRoughness: 0.04,
      iridescence: 0.65,
      iridescenceIOR: 1.52,
      iridescenceThicknessRange: [220, 620],
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
    });

    const cyanEdgeMat = new THREE.LineBasicMaterial({
      color: 0x22e6ff,
      transparent: true,
      opacity: 0.46,
    });

    const goldEdgeMat = new THREE.LineBasicMaterial({
      color: 0xf0d295,
      transparent: true,
      opacity: 0.52,
    });

    const faintEdgeMat = new THREE.LineBasicMaterial({
      color: 0x9cdfff,
      transparent: true,
      opacity: 0.24,
    });

    materials.push(
      opticalGlassMat,
      flutedGlassMat,
      smokedGlassMat,
      champagneGoldMat,
      deepGraphiteMat,
      satinTitaniumMat,
      liquidGoldRibbonMat,
      liquidCyanRibbonMat,
      cyanEdgeMat,
      goldEdgeMat,
      faintEdgeMat,
    );

    const root = new THREE.Group();
    root.position.set(0, 0.06, 0);
    scene.add(root);

    const floatingElements: FloatingElement[] = [];

    function registerElement(
      obj: THREE.Object3D,
      explodeVec: THREE.Vector3,
      floatAmp: THREE.Vector3,
      floatFreq: THREE.Vector3,
      rotAmp: THREE.Vector3,
      rotFreq: THREE.Vector3,
      morphAmp: THREE.Vector3,
      morphFreq: number,
      phase: number,
    ) {
      root.add(obj);
      floatingElements.push({
        mesh: obj,
        basePos: obj.position.clone(),
        baseRot: obj.rotation.clone(),
        baseScale: obj.scale.clone(),
        explodeVec,
        floatAmp,
        floatFreq,
        rotAmp,
        rotFreq,
        morphAmp,
        morphFreq,
        phase,
      });
    }

    function createArchitecturalPiece(
      shape: THREE.Shape,
      depth: number,
      material: THREE.Material,
      edgeMaterial?: THREE.LineBasicMaterial,
      bevelSize = 0.032,
      bevelThickness = 0.032,
    ): THREE.Group {
      const group = new THREE.Group();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize,
        bevelThickness,
      });
      geo.center();
      geometries.push(geo);

      const mesh = new THREE.Mesh(geo, material);
      group.add(mesh);

      if (edgeMaterial) {
        const edgesGeo = new THREE.EdgesGeometry(geo, 28);
        geometries.push(edgesGeo);
        const lines = new THREE.LineSegments(edgesGeo, edgeMaterial);
        lines.scale.setScalar(1.003);
        group.add(lines);
      }
      return group;
    }

    // ---- 1. Primary Tall Sculptural Glass Monolith (Main Anchor) ----
    const mainMonolith = createArchitecturalPiece(
      createChamferedRectShape(1.92, 3.85, 0.24),
      0.16,
      opticalGlassMat,
      cyanEdgeMat,
      0.025,
      0.025,
    );
    mainMonolith.position.set(-0.35, 0.14, -0.35);
    mainMonolith.rotation.set(0.08, -0.34, -0.07);
    registerElement(
      mainMonolith,
      new THREE.Vector3(-0.35, 0.18, -0.45),
      new THREE.Vector3(0.04, 0.08, 0.05),
      new THREE.Vector3(0.32, 0.44, 0.27),
      new THREE.Vector3(0.025, 0.055, 0.022),
      new THREE.Vector3(0.28, 0.22, 0.19),
      new THREE.Vector3(0.02, 0.035, 0.0),
      0.34,
      0.2,
    );

    // ---- 2. Fluted Cantilever Glass Fin (Foreground Diagonal Cut) ----
    const flutedFin = createArchitecturalPiece(
      createChamferedRectShape(1.42, 3.1, 0.18),
      0.08,
      flutedGlassMat,
      faintEdgeMat,
      0.018,
      0.018,
    );
    flutedFin.position.set(1.08, -0.06, 0.68);
    flutedFin.rotation.set(-0.08, 0.48, 0.12);
    registerElement(
      flutedFin,
      new THREE.Vector3(0.68, -0.1, 0.55),
      new THREE.Vector3(0.055, 0.095, 0.065),
      new THREE.Vector3(0.41, 0.52, 0.31),
      new THREE.Vector3(0.03, 0.06, 0.028),
      new THREE.Vector3(0.25, 0.33, 0.24),
      new THREE.Vector3(0.03, 0.04, 0.0),
      0.41,
      1.3,
    );

    // ---- 3. Rear Smoked Obsidian Glass Architectural Counter-Slab ----
    const rearSlab = createArchitecturalPiece(
      createChamferedRectShape(2.55, 2.72, 0.28),
      0.14,
      smokedGlassMat,
      goldEdgeMat,
      0.024,
      0.024,
    );
    rearSlab.position.set(0.42, 0.24, -1.42);
    rearSlab.rotation.set(0.11, -0.52, 0.14);
    registerElement(
      rearSlab,
      new THREE.Vector3(0.25, 0.22, -0.82),
      new THREE.Vector3(0.035, 0.06, 0.04),
      new THREE.Vector3(0.26, 0.36, 0.22),
      new THREE.Vector3(0.022, 0.042, 0.018),
      new THREE.Vector3(0.19, 0.24, 0.21),
      new THREE.Vector3(0.025, 0.02, 0.0),
      0.29,
      2.6,
    );

    // ---- 4. Champagne-Gold Hollow Architectural Aperture Frame ----
    const goldFrame = createArchitecturalPiece(
      createHollowFrameShape(2.65, 3.25, 0.16, 0.26),
      0.14,
      champagneGoldMat,
      goldEdgeMat,
      0.026,
      0.024,
    );
    goldFrame.position.set(0.12, -0.05, 0.15);
    goldFrame.rotation.set(0.24, 0.36, -0.18);
    registerElement(
      goldFrame,
      new THREE.Vector3(0.12, 0.28, 0.38),
      new THREE.Vector3(0.05, 0.075, 0.045),
      new THREE.Vector3(0.36, 0.42, 0.29),
      new THREE.Vector3(0.035, 0.055, 0.03),
      new THREE.Vector3(0.22, 0.29, 0.26),
      new THREE.Vector3(0.03, 0.025, 0.0),
      0.31,
      0.9,
    );

    // ---- 5. Interlocking Champagne-Gold Cantilever L-Bracket (Lower Right) ----
    const goldBracket = createArchitecturalPiece(
      createCantileverBracketShape(2.05, 1.55, 0.22, 0.05),
      0.18,
      champagneGoldMat,
      goldEdgeMat,
      0.02,
      0.02,
    );
    goldBracket.position.set(0.85, -1.02, 0.22);
    goldBracket.rotation.set(0.16, -0.45, 0.08);
    registerElement(
      goldBracket,
      new THREE.Vector3(0.55, -0.45, 0.32),
      new THREE.Vector3(0.045, 0.085, 0.05),
      new THREE.Vector3(0.44, 0.38, 0.33),
      new THREE.Vector3(0.028, 0.048, 0.035),
      new THREE.Vector3(0.31, 0.25, 0.29),
      new THREE.Vector3(0.035, 0.015, 0.0),
      0.38,
      1.95,
    );

    // ---- 6. Deep Graphite Stepped Architectural Plinth Wing (Upper Left) ----
    const graphiteWing = createArchitecturalPiece(
      createCantileverBracketShape(1.85, 1.38, 0.2, 0.045),
      0.22,
      deepGraphiteMat,
      cyanEdgeMat,
      0.018,
      0.018,
    );
    graphiteWing.position.set(-1.35, 0.85, -0.25);
    graphiteWing.rotation.set(-0.22, 0.38, Math.PI + 0.14);
    registerElement(
      graphiteWing,
      new THREE.Vector3(-0.72, 0.48, -0.22),
      new THREE.Vector3(0.05, 0.07, 0.04),
      new THREE.Vector3(0.35, 0.49, 0.27),
      new THREE.Vector3(0.03, 0.045, 0.024),
      new THREE.Vector3(0.28, 0.24, 0.31),
      new THREE.Vector3(0.028, 0.03, 0.0),
      0.35,
      3.4,
    );

    // ---- 7. Suspended Horizontal Optical Glass Canopy Plane ----
    const skylightPlate = createArchitecturalPiece(
      createChamferedRectShape(3.15, 1.48, 0.22),
      0.07,
      opticalGlassMat,
      cyanEdgeMat,
      0.014,
      0.014,
    );
    skylightPlate.position.set(-0.08, 1.32, 0.12);
    skylightPlate.rotation.set(Math.PI * 0.43, 0.08, -0.24);
    registerElement(
      skylightPlate,
      new THREE.Vector3(-0.05, 0.72, 0.28),
      new THREE.Vector3(0.045, 0.09, 0.05),
      new THREE.Vector3(0.29, 0.47, 0.32),
      new THREE.Vector3(0.032, 0.05, 0.028),
      new THREE.Vector3(0.24, 0.22, 0.26),
      new THREE.Vector3(0.035, 0.02, 0.0),
      0.32,
      4.2,
    );

    // ---- 8. Satin Titanium Horizontal Louver Array ----
    const louverGroup = new THREE.Group();
    const louverGeo = new THREE.BoxGeometry(1.58, 0.045, 0.22);
    geometries.push(louverGeo);
    for (let i = 0; i < 6; i++) {
      const bar = new THREE.Mesh(louverGeo, i % 2 === 0 ? satinTitaniumMat : deepGraphiteMat);
      bar.position.set(0, (i - 2.5) * 0.19, i * 0.025);
      bar.rotation.z = -0.06;
      louverGroup.add(bar);
    }
    louverGroup.position.set(-1.12, -0.68, 0.58);
    louverGroup.rotation.set(0.14, 0.46, 0.05);
    registerElement(
      louverGroup,
      new THREE.Vector3(-0.76, -0.35, 0.46),
      new THREE.Vector3(0.04, 0.085, 0.045),
      new THREE.Vector3(0.39, 0.46, 0.31),
      new THREE.Vector3(0.025, 0.045, 0.02),
      new THREE.Vector3(0.27, 0.32, 0.23),
      new THREE.Vector3(0.02, 0.055, 0.0),
      0.43,
      2.15,
    );

    // ---- 9. Thin Architectural Champagne & Cyan Light Blades (Crisp Linear Accents) ----
    const accentBeamGeo = new THREE.BoxGeometry(0.04, 2.85, 0.04);
    geometries.push(accentBeamGeo);

    const beamSpecs = [
      { pos: [-1.52, 0.25, 0.65], rot: [0.05, 0.2, 0.28], mat: champagneGoldMat, exp: [-0.85, 0.15, 0.4] },
      { pos: [1.62, 0.52, -0.18], rot: [-0.08, -0.22, -0.24], mat: champagneGoldMat, exp: [0.92, 0.28, 0.1] },
      { pos: [0.55, -0.95, 1.05], rot: [0.12, 0.18, Math.PI * 0.42], mat: satinTitaniumMat, exp: [0.42, -0.58, 0.65] },
    ];
    beamSpecs.forEach((b, idx) => {
      const m = new THREE.Mesh(accentBeamGeo, b.mat);
      m.position.set(b.pos[0], b.pos[1], b.pos[2]);
      m.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
      registerElement(
        m,
        new THREE.Vector3(b.exp[0], b.exp[1], b.exp[2]),
        new THREE.Vector3(0.05, 0.11, 0.055),
        new THREE.Vector3(0.45 + idx * 0.08, 0.38, 0.31),
        new THREE.Vector3(0.04, 0.03, 0.045),
        new THREE.Vector3(0.28, 0.24, 0.33),
        new THREE.Vector3(0.0, 0.08, 0.0),
        0.48 + idx * 0.07,
        idx * 1.45,
      );
    });

    // ---- 10. Fluid Liquid-Metal Sculptural Ribbons (NO spheres/rings!) ----
    const goldRibbonGeo = new THREE.PlaneGeometry(4.3, 1.02, 64, 18);
    geometries.push(goldRibbonGeo);
    const goldRibbonMesh = new THREE.Mesh(goldRibbonGeo, liquidGoldRibbonMat);
    goldRibbonMesh.position.set(0.04, 0.02, 0.36);
    goldRibbonMesh.rotation.set(0.18, -0.14, 0.26);
    root.add(goldRibbonMesh);

    const goldRibbon: RibbonSurface = {
      geometry: goldRibbonGeo,
      basePositions: new Float32Array(goldRibbonGeo.getAttribute('position').array as Float32Array),
      mesh: goldRibbonMesh,
      waveSpeed: 0.72,
      waveAmp: 0.34,
      twistAmt: 1.15,
      archHeight: 0.56,
      archSpan: 4.3,
      phaseOffset: 0.0,
      secondaryTilt: 0.28,
    };

    const cyanRibbonGeo = new THREE.PlaneGeometry(3.85, 0.62, 56, 14);
    geometries.push(cyanRibbonGeo);
    const cyanRibbonMesh = new THREE.Mesh(cyanRibbonGeo, liquidCyanRibbonMat);
    cyanRibbonMesh.position.set(-0.14, -0.26, -0.12);
    cyanRibbonMesh.rotation.set(-0.24, 0.22, -0.34);
    root.add(cyanRibbonMesh);

    const cyanRibbon: RibbonSurface = {
      geometry: cyanRibbonGeo,
      basePositions: new Float32Array(cyanRibbonGeo.getAttribute('position').array as Float32Array),
      mesh: cyanRibbonMesh,
      waveSpeed: 0.85,
      waveAmp: 0.26,
      twistAmt: -1.35,
      archHeight: 0.44,
      archSpan: 3.85,
      phaseOffset: 2.1,
      secondaryTilt: -0.22,
    };

    // ---- 11. Floating Translucent Geometric Prism Shards ----
    const shardGeoSmall = createChamferedRectShape(0.38, 0.72, 0.06);
    const shardGeoThin = createChamferedRectShape(0.24, 0.92, 0.04);
    const shardGeoSquare = createChamferedRectShape(0.46, 0.46, 0.08);

    const shardConfigs: Array<{
      shape: THREE.Shape;
      depth: number;
      pos: [number, number, number];
      rot: [number, number, number];
      mat: THREE.Material;
      edge: THREE.LineBasicMaterial;
      exp: [number, number, number];
    }> = [
      { shape: shardGeoSmall, depth: 0.06, pos: [-2.05, 1.38, 0.35], rot: [0.4, 0.6, -0.35], mat: opticalGlassMat, edge: cyanEdgeMat, exp: [-0.95, 0.65, 0.35] },
      { shape: shardGeoSquare, depth: 0.08, pos: [2.02, 1.18, 0.22], rot: [-0.35, -0.55, 0.48], mat: champagneGoldMat, edge: goldEdgeMat, exp: [0.95, 0.58, 0.4] },
      { shape: shardGeoThin, depth: 0.05, pos: [-1.88, -1.25, 0.92], rot: [0.22, 0.7, 0.55], mat: champagneGoldMat, edge: goldEdgeMat, exp: [-0.88, -0.62, 0.55] },
      { shape: shardGeoSmall, depth: 0.07, pos: [1.96, -1.32, 0.52], rot: [-0.4, -0.3, -0.52], mat: flutedGlassMat, edge: cyanEdgeMat, exp: [0.92, -0.68, 0.48] },
      { shape: shardGeoSquare, depth: 0.05, pos: [0.35, 1.92, -0.55], rot: [0.65, 0.25, 0.38], mat: opticalGlassMat, edge: goldEdgeMat, exp: [0.22, 0.88, -0.25] },
      { shape: shardGeoThin, depth: 0.06, pos: [-0.62, -1.78, 0.15], rot: [-0.25, 0.48, -0.65], mat: deepGraphiteMat, edge: cyanEdgeMat, exp: [-0.35, -0.82, 0.35] },
      { shape: shardGeoSmall, depth: 0.04, pos: [1.45, 0.36, 1.32], rot: [0.55, -0.4, 0.25], mat: opticalGlassMat, edge: cyanEdgeMat, exp: [0.82, 0.18, 0.78] },
      { shape: shardGeoSquare, depth: 0.04, pos: [-1.42, 0.12, 1.18], rot: [-0.45, 0.35, 0.6], mat: satinTitaniumMat, edge: faintEdgeMat, exp: [-0.78, 0.08, 0.72] },
      { shape: shardGeoThin, depth: 0.05, pos: [0.92, 1.56, -1.15], rot: [0.3, -0.65, -0.42], mat: smokedGlassMat, edge: goldEdgeMat, exp: [0.52, 0.72, -0.55] },
      { shape: shardGeoSmall, depth: 0.05, pos: [-1.15, -0.35, -1.25], rot: [-0.38, 0.52, 0.32], mat: champagneGoldMat, edge: goldEdgeMat, exp: [-0.68, -0.22, -0.6] },
    ];

    shardConfigs.forEach((cfg, idx) => {
      const piece = createArchitecturalPiece(cfg.shape, cfg.depth, cfg.mat, cfg.edge, 0.014, 0.014);
      piece.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      piece.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
      registerElement(
        piece,
        new THREE.Vector3(cfg.exp[0], cfg.exp[1], cfg.exp[2]),
        new THREE.Vector3(0.08, 0.15, 0.09),
        new THREE.Vector3(0.42 + (idx % 4) * 0.09, 0.5 + (idx % 3) * 0.11, 0.36 + (idx % 5) * 0.06),
        new THREE.Vector3(0.14, 0.18, 0.12),
        new THREE.Vector3(0.24 + (idx % 3) * 0.08, 0.31, 0.27 + (idx % 4) * 0.05),
        new THREE.Vector3(0.09, 0.11, 0.02),
        0.5 + (idx % 5) * 0.1,
        idx * 0.78,
      );
    });

    // ---- 12. Subtle Atmospheric Dust Motes (Champagne Gold & Electric Cyan) ----
    const particleCount = isMobile ? 95 : 150;
    const pPositions = new Float32Array(particleCount * 3);
    const pBasePos = new Float32Array(particleCount * 3);
    const pColors = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    const goldColor = new THREE.Color(0xf6dcab);
    const cyanColor = new THREE.Color(0x30e7ff);
    const iceColor = new THREE.Color(0xeaf6ff);

    for (let i = 0; i < particleCount; i++) {
      // Deterministic pseudo-random distribution (zero jitter across reloads)
      const s1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453;
      const s2 = Math.sin(i * 78.233 + 4.56) * 43758.5453;
      const s3 = Math.sin(i * 39.425 + 7.89) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const r2 = s2 - Math.floor(s2);
      const r3 = s3 - Math.floor(s3);

      const x = (r1 - 0.5) * 6.8;
      const y = (r2 - 0.5) * 5.2;
      const z = (r3 - 0.5) * 4.4;

      const i3 = i * 3;
      pPositions[i3] = x;
      pPositions[i3 + 1] = y;
      pPositions[i3 + 2] = z;
      pBasePos[i3] = x;
      pBasePos[i3 + 1] = y;
      pBasePos[i3 + 2] = z;

      const col = i % 3 === 0 ? goldColor : i % 3 === 1 ? cyanColor : iceColor;
      pColors[i3] = col.r;
      pColors[i3 + 1] = col.g;
      pColors[i3 + 2] = col.b;
      pSpeeds[i] = 0.12 + (r1 * 0.18);
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
    geometries.push(particleGeo);

    const particleMat = new THREE.PointsMaterial({
      size: isMobile ? 0.085 : 0.095,
      map: diamondTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    materials.push(particleMat);

    const particles = new THREE.Points(particleGeo, particleMat);
    root.add(particles);

    // ---- Pre-allocated Runtime State (zero GC allocations inside RAF) ----
    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    let scrollTarget = 0;
    let scrollCurrent = 0;
    let activeFocusTilt = 0;
    const tempGoldCol = new THREE.Color();
    const tempCyanCol = new THREE.Color();
    const lookTarget = new THREE.Vector3(0, 0.06, 0);

    const onPointerMove = (e: PointerEvent) => {
      pointerTarget.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      pointerTarget.y = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
    };

    const onScroll = () => {
      const heroH = Math.max(window.innerHeight * 0.9, 640);
      scrollTarget = Math.max(0, Math.min(1, window.scrollY / heroH));
    };
    onScroll();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    // Apply initial clean composition
    deformLiquidRibbon(goldRibbon, 0.4, 0);
    deformLiquidRibbon(cyanRibbon, 0.4, 0);

    let lastTime = performance.now();
    let elapsed = 0.4;
    let rafId = 0;
    let afterDrawTimer = 0;
    let isVisible = true;
    let isPageVisible = !document.hidden;
    let disposed = false;

    const renderFrame = (dt: number, animate: boolean) => {
      const safeDt = Math.min(dt, 0.05);
      if (animate) {
        elapsed += safeDt;
      }

      // Smooth damped pointer parallax & scroll morphing
      pointerCurrent.x = THREE.MathUtils.damp(pointerCurrent.x, pointerTarget.x, 3.2, safeDt);
      pointerCurrent.y = THREE.MathUtils.damp(pointerCurrent.y, pointerTarget.y, 3.2, safeDt);
      scrollCurrent = THREE.MathUtils.damp(scrollCurrent, scrollTarget, 4.0, safeDt);

      // Smoothly modulate champagne-gold & electric-cyan accent lighting by active role
      const palette = ROLE_PALETTES[focusRef.current % ROLE_PALETTES.length] ?? ROLE_PALETTES[0];
      tempGoldCol.setHex(palette.gold);
      tempCyanCol.setHex(palette.cyan);
      keyGold.color.lerp(tempGoldCol, Math.min(1, safeDt * 3.5));
      rimCyan.color.lerp(tempCyanCol, Math.min(1, safeDt * 3.5));
      sweepCyanLight.color.lerp(tempCyanCol, Math.min(1, safeDt * 3.5));
      if (softboxCyan) softboxCyan.color.lerp(tempCyanCol, Math.min(1, safeDt * 3.0));
      activeFocusTilt = THREE.MathUtils.damp(activeFocusTilt, palette.tilt, 2.5, safeDt);

      // Orbit drifting lighting smoothly across beveled metallic surfaces (no rings!)
      sweepGoldLight.position.x = Math.cos(elapsed * 0.42) * 3.4 + 0.5;
      sweepGoldLight.position.y = Math.sin(elapsed * 0.31) * 2.2 + 0.9;
      sweepGoldLight.position.z = Math.sin(elapsed * 0.38) * 1.6 + 2.8;

      sweepCyanLight.position.x = -Math.cos(elapsed * 0.36 + 0.8) * 3.3;
      sweepCyanLight.position.y = Math.cos(elapsed * 0.28) * 1.8 - 0.5;
      sweepCyanLight.position.z = Math.sin(elapsed * 0.33 + 1.2) * 1.4 + 2.5;

      // Subtle architectural root poise responding to mouse parallax + scroll progression
      root.rotation.y =
        pointerCurrent.x * 0.26 +
        Math.sin(elapsed * 0.16) * 0.08 +
        scrollCurrent * 0.42 +
        activeFocusTilt;
      root.rotation.x =
        pointerCurrent.y * 0.14 +
        Math.cos(elapsed * 0.13) * 0.045 -
        scrollCurrent * 0.16;
      root.position.y = 0.06 + Math.sin(elapsed * 0.24) * 0.08 + scrollCurrent * 0.22;

      // Camera parallax depth
      camera.position.x = 1.1 + pointerCurrent.x * 0.48 - scrollCurrent * 0.65;
      camera.position.y = 0.52 - pointerCurrent.y * 0.34 + scrollCurrent * 0.38;
      camera.position.z = baseCamZ + scrollCurrent * 0.85;
      camera.lookAt(lookTarget);

      // Independent floating physics, subtle rotation & slow geometric morphing
      for (let i = 0; i < floatingElements.length; i++) {
        const el = floatingElements[i];
        const t = elapsed + el.phase;
        el.mesh.position.set(
          el.basePos.x +
            Math.sin(t * el.floatFreq.x) * el.floatAmp.x +
            el.explodeVec.x * scrollCurrent,
          el.basePos.y +
            Math.cos(t * el.floatFreq.y) * el.floatAmp.y +
            el.explodeVec.y * scrollCurrent,
          el.basePos.z +
            Math.sin(t * el.floatFreq.z + 0.9) * el.floatAmp.z +
            el.explodeVec.z * scrollCurrent,
        );
        el.mesh.rotation.set(
          el.baseRot.x + Math.sin(t * el.rotFreq.x) * el.rotAmp.x + scrollCurrent * el.rotAmp.x * 1.4,
          el.baseRot.y + Math.cos(t * el.rotFreq.y) * el.rotAmp.y + scrollCurrent * el.rotAmp.y * 1.8,
          el.baseRot.z + Math.sin(t * el.rotFreq.z + 0.5) * el.rotAmp.z,
        );
        const m = Math.sin(t * el.morphFreq);
        el.mesh.scale.set(
          el.baseScale.x * (1 + m * el.morphAmp.x),
          el.baseScale.y * (1 - m * el.morphAmp.y * 0.85),
          el.baseScale.z * (1 + m * el.morphAmp.z),
        );
      }

      // Morph sculptural liquid-metal ribbons smoothly
      if (animate || Math.abs(scrollTarget - scrollCurrent) > 0.001) {
        deformLiquidRibbon(goldRibbon, elapsed, scrollCurrent);
        deformLiquidRibbon(cyanRibbon, elapsed, scrollCurrent);
        goldRibbonMesh.rotation.z = 0.26 + Math.sin(elapsed * 0.22) * 0.06 + scrollCurrent * 0.14;
        cyanRibbonMesh.rotation.z = -0.34 - Math.cos(elapsed * 0.25) * 0.07 - scrollCurrent * 0.16;
      }

      // Drift diamond atmospheric motes upward and across depth
      if (animate) {
        const pAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = pAttr.array as Float32Array;
        for (let i = 0; i < particleCount; i++) {
          const i3 = i * 3;
          const speed = pSpeeds[i];
          const yOffset = ((elapsed * speed + pBasePos[i3 + 1] + 2.8) % 5.6) - 2.8;
          arr[i3] = pBasePos[i3] + Math.sin(elapsed * 0.35 + i * 0.7) * 0.22;
          arr[i3 + 1] = yOffset;
          arr[i3 + 2] = pBasePos[i3 + 2] + Math.cos(elapsed * 0.28 + i * 0.5) * 0.18;
        }
        pAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    const scheduleNext = () => {
      if (disposed || prefersReducedMotion || !isVisible || !isPageVisible) return;
      if (isSoftwareGl) {
        // Software WebGL pacing so frames never starve the main thread
        afterDrawTimer = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 42);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = (now - lastTime) * 0.001;
      lastTime = now;
      renderFrame(dt, true);
      scheduleNext();
    };

    // Initial crisp render
    renderFrame(0.016, !prefersReducedMotion);
    if (!prefersReducedMotion) {
      scheduleNext();
    }

    // Resize observer for responsive viewport fitting
    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 200);
        const h = Math.max(entry.contentRect.height, 260);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        const mobileNow = window.innerWidth < 768;
        const dprCap = isSoftwareGl ? 1 : mobileNow ? 1.5 : 2;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
        renderer.setSize(w, h, false);
        if (prefersReducedMotion || !isVisible || !isPageVisible) {
          renderer.render(scene, camera);
        }
      }
    });
    resizeObserver.observe(container);

    // Pause animation when scrolled offscreen or tab hidden
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const nextVis = Boolean(entry && entry.isIntersecting);
        if (nextVis !== isVisible) {
          isVisible = nextVis;
          if (isVisible && isPageVisible && !prefersReducedMotion && !disposed) {
            lastTime = performance.now();
            scheduleNext();
          } else {
            cancelAnimationFrame(rafId);
            window.clearTimeout(afterDrawTimer);
          }
        }
      },
      { threshold: 0.05 },
    );
    io.observe(container);

    const onVisibility = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible && isVisible && !prefersReducedMotion && !disposed) {
        lastTime = performance.now();
        scheduleNext();
      } else {
        cancelAnimationFrame(rafId);
        window.clearTimeout(afterDrawTimer);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(rafId);
      window.clearTimeout(afterDrawTimer);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(afterDrawTimer);
      resizeObserver.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      canvas.removeEventListener('webglcontextlost', onContextLost);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-[380px] sm:h-[440px] lg:h-[500px] select-none pointer-events-none ${className}`}
      aria-label="Abstract architectural light installation"
    />
  );
}
