import { useEffect, useId, useRef, useState } from 'react';

export type RobotLifecycleState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'responding'
  | 'executing'
  | 'success'
  | 'error';

export interface OrventraHumanoid3DProps {
  /** Accent mode index (0-4) to smoothly shift purple/gold rim highlights */
  focusIndex?: number;
  /** External activation trigger (increment to play poised activation pulse) */
  activationSignal?: number;
  /** Real Live Agent lifecycle state controlling illumination & gesture energy */
  state?: RobotLifecycleState;
  /** Visual framing preset */
  variant?: 'hero' | 'showcase' | 'compact';
  /** Subtle hovered lighting boost when inside an interactive showcase container */
  containerHovered?: boolean;
  className?: string;
}

const STATE_AURA: Record<
  RobotLifecycleState,
  {
    rim: string;
    edge: string;
    gold: string;
    eyeCore: string;
    eyeGlow: string;
    gestureTempo: number;
  }
> = {
  idle: {
    rim: 'rgba(109, 40, 217, 0.22)',
    edge: 'rgba(168, 85, 247, 0.45)',
    gold: 'rgba(230, 200, 138, 0.34)',
    eyeCore: '#F5E8FF',
    eyeGlow: 'rgba(168, 85, 247, 0.88)',
    gestureTempo: 1.0,
  },
  listening: {
    rim: 'rgba(139, 92, 246, 0.34)',
    edge: 'rgba(216, 180, 254, 0.56)',
    gold: 'rgba(230, 200, 138, 0.40)',
    eyeCore: '#FFFFFF',
    eyeGlow: 'rgba(216, 180, 254, 0.96)',
    gestureTempo: 1.15,
  },
  thinking: {
    rim: 'rgba(91, 33, 182, 0.36)',
    edge: 'rgba(230, 200, 138, 0.52)',
    gold: 'rgba(230, 200, 138, 0.55)',
    eyeCore: '#FDF4DC',
    eyeGlow: 'rgba(230, 200, 138, 0.88)',
    gestureTempo: 1.25,
  },
  responding: {
    rim: 'rgba(147, 51, 234, 0.32)',
    edge: 'rgba(216, 180, 254, 0.54)',
    gold: 'rgba(230, 200, 138, 0.38)',
    eyeCore: '#FAF5FF',
    eyeGlow: 'rgba(192, 132, 252, 0.95)',
    gestureTempo: 1.22,
  },
  executing: {
    rim: 'rgba(124, 58, 237, 0.34)',
    edge: 'rgba(125, 217, 154, 0.44)',
    gold: 'rgba(230, 200, 138, 0.36)',
    eyeCore: '#ECFFF4',
    eyeGlow: 'rgba(125, 217, 154, 0.88)',
    gestureTempo: 1.28,
  },
  success: {
    rim: 'rgba(125, 217, 154, 0.24)',
    edge: 'rgba(196, 181, 253, 0.48)',
    gold: 'rgba(230, 200, 138, 0.38)',
    eyeCore: '#ECFFF4',
    eyeGlow: 'rgba(125, 217, 154, 0.88)',
    gestureTempo: 1.08,
  },
  error: {
    rim: 'rgba(230, 125, 132, 0.24)',
    edge: 'rgba(230, 125, 132, 0.42)',
    gold: 'rgba(230, 200, 138, 0.26)',
    eyeCore: '#FFE4E6',
    eyeGlow: 'rgba(230, 125, 132, 0.88)',
    gestureTempo: 0.85,
  },
};

const FOCUS_TINTS = [
  'rgba(109, 40, 217, 0.24)',
  'rgba(139, 92, 246, 0.22)',
  'rgba(79, 27, 226, 0.28)',
  'rgba(230, 200, 138, 0.14)',
  'rgba(125, 217, 154, 0.14)',
];

/** Smooth autonomous look-around sequence (up, down, left, right) when no cursor moves */
function sampleIdleHeadLook(t: number): { x: number; y: number } {
  const x =
    Math.sin(t * 0.56) * 0.58 +
    Math.sin(t * 1.15 + 0.8) * 0.22 +
    Math.sin(t * 0.24 - 0.3) * 0.14;
  const y =
    Math.cos(t * 0.44 + 0.35) * 0.44 +
    Math.sin(t * 0.92 - 0.7) * 0.18 +
    Math.sin(t * 0.21) * 0.10;
  return {
    x: Math.max(-0.9, Math.min(0.9, x)),
    y: Math.max(-0.8, Math.min(0.8, y)),
  };
}

/** Smooth continuous upper-body arm & finger gesture waveforms (raises/lowers, elbow flex, wrist wave, finger open/close) */
function sampleArmGesture(
  t: number,
  side: 'left' | 'right',
  tempo: number,
): {
  abductDeg: number;
  shoulderLiftXDeg: number;
  elbowFlexXDeg: number;
  elbowSweepZDeg: number;
  wristRollYDeg: number;
  wristTiltZDeg: number;
  fingerCurl: number;
  fingerSpread: number;
} {
  const phase = side === 'left' ? 0 : 1.75;
  const w = t * tempo;

  // Alternate smooth phrase envelopes so arms take turns leading gently or opening wide together
  const wavePrimary = Math.sin(w * 0.62 + phase); // -1..1 (~10s cycle)
  const waveSecondary = Math.sin(w * 1.18 + phase * 0.7 + 0.6); // -1..1
  const openEnvelope = (Math.sin(w * 0.34 + phase * 0.35) + 1) * 0.5; // 0..1 broad open vs conversational lift

  // Shoulder: raises out (abduction) and subtly swings forward
  const abductDeg = 16 + openEnvelope * 14 + wavePrimary * 5.5;
  const shoulderLiftXDeg = 10 + (1 - openEnvelope) * 14 + waveSecondary * 5;

  // Elbow: alternates between poised relaxed extension (~22deg) and expressive raised flex (~68deg)
  const flexAmount = (1 - openEnvelope) * 0.65 + (wavePrimary * 0.5 + 0.5) * 0.35;
  const elbowFlexXDeg = 20 + flexAmount * 48;
  const elbowSweepZDeg = 8 + flexAmount * 28 + waveSecondary * 6;

  // Wrist & hand: smooth conversational palm open/inward turn + gentle wave tilt
  const wristRollYDeg = (openEnvelope - 0.5) * 44 + waveSecondary * 14;
  const wristTiltZDeg = Math.sin(w * 1.32 + phase + 0.9) * 13;

  // Fingers: gently close during conversational lift, spread open during wide gesture
  const fingerCurl = 0.25 + flexAmount * 0.55 + waveSecondary * 0.14;
  const fingerSpread = 0.3 + openEnvelope * 0.65 - waveSecondary * 0.12;

  return {
    abductDeg,
    shoulderLiftXDeg,
    elbowFlexXDeg,
    elbowSweepZDeg,
    wristRollYDeg,
    wristTiltZDeg,
    fingerCurl: Math.max(0.08, Math.min(0.95, fingerCurl)),
    fingerSpread: Math.max(0.1, Math.min(1, fingerSpread)),
  };
}

/**
 * Layered Glossy Obsidian-Black Humanoid Robot matched to ORVENTRA AI's dark purple/gold theme.
 * - Hierarchical 3D/SVG articulated structure:
 *   pelvis & full legs -> breathing torso -> 3D reflective helmet/visor & eyes
 *   -> left & right shoulders -> upper arms -> rotary elbows & forearms -> wrists & 5-finger hands.
 * - Real multi-joint animation at 60fps:
 *   * Head tracks global cursor up/down/left/right cleanly, returning gracefully to center/idle on leave.
 *   * In idle (or on touch devices), head looks around naturally while arms, elbows, wrists, and fingers
 *     perform smooth continuous conversational & welcoming gestures with slight torso breathing.
 *   * When the cursor moves near the robot, the head locks onto it and the closer arm subtly reaches/lifts toward that side.
 */
export function OrventraHumanoid3D({
  focusIndex = 0,
  activationSignal = 0,
  state = 'idle',
  variant = 'showcase',
  containerHovered = false,
  className = '',
}: OrventraHumanoid3DProps) {
  const uid = useId().replace(/:/g, '');
  const idObsidian = `ov-obs-${uid}`;
  const idVisor = `ov-visor-${uid}`;
  const idSpecLeft = `ov-specl-${uid}`;
  const idSpecRight = `ov-specr-${uid}`;
  const idChest = `ov-chest-${uid}`;
  const idRimPurple = `ov-rimp-${uid}`;
  const idMetalJoint = `ov-joint-${uid}`;
  const idGoldSeam = `ov-gold-${uid}`;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const figureBoxRef = useRef<HTMLDivElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);
  const torsoLayerRef = useRef<HTMLDivElement | null>(null);
  const legsLayerRef = useRef<HTMLDivElement | null>(null);
  const headLayerRef = useRef<HTMLDivElement | null>(null);
  const visorSheenRef = useRef<SVGGElement | null>(null);
  const eyesRef = useRef<SVGGElement | null>(null);
  const eyeBlinkRef = useRef<SVGGElement | null>(null);

  // Left arm joint refs (parent -> child)
  const leftShoulderRef = useRef<HTMLDivElement | null>(null);
  const leftElbowRef = useRef<HTMLDivElement | null>(null);
  const leftWristRef = useRef<HTMLDivElement | null>(null);
  const leftThumbRef = useRef<SVGGElement | null>(null);
  const leftFingersUpperRef = useRef<SVGGElement | null>(null);
  const leftFingersLowerRef = useRef<SVGGElement | null>(null);

  // Right arm joint refs (parent -> child)
  const rightShoulderRef = useRef<HTMLDivElement | null>(null);
  const rightElbowRef = useRef<HTMLDivElement | null>(null);
  const rightWristRef = useRef<HTMLDivElement | null>(null);
  const rightThumbRef = useRef<SVGGElement | null>(null);
  const rightFingersUpperRef = useRef<SVGGElement | null>(null);
  const rightFingersLowerRef = useRef<SVGGElement | null>(null);

  const [inView, setInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hasFinePointer, setHasFinePointer] = useState(true);

  const motionStateRef = useRef({
    cursorX: 0,
    cursorY: 0,
    proximity: 0,
    cursorActive: false,
    lastCursorAt: 0,
    idleBlend: 1,
    curX: 0,
    curY: 0,
    curProx: 0,
    vx: 0,
    vy: 0,
    pulseBoost: 0,
    nextBlinkAt: 3.2,
    blinkProgress: -1,
  });

  useEffect(() => {
    const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mqPointer = window.matchMedia('(any-pointer: fine), (pointer: fine)');
    setReducedMotion(mqReduce.matches);
    setHasFinePointer(mqPointer.matches);

    const onReduceChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    const onPointerChange = (e: MediaQueryListEvent) => setHasFinePointer(e.matches);

    mqReduce.addEventListener?.('change', onReduceChange);
    mqPointer.addEventListener?.('change', onPointerChange);
    return () => {
      mqReduce.removeEventListener?.('change', onReduceChange);
      mqPointer.removeEventListener?.('change', onPointerChange);
    };
  }, []);

  useEffect(() => {
    if (activationSignal > 0 && !reducedMotion) {
      motionStateRef.current.pulseBoost = 1;
    }
  }, [activationSignal, reducedMotion]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '120px 0px', threshold: 0.01 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Global viewport cursor tracking (window pointermove + mousemove)
  useEffect(() => {
    if (reducedMotion || !hasFinePointer || !inView) {
      motionStateRef.current.cursorActive = false;
      motionStateRef.current.cursorX = 0;
      motionStateRef.current.cursorY = 0;
      motionStateRef.current.proximity = 0;
      return;
    }

    const updateFromClient = (clientX: number, clientY: number) => {
      const box = figureBoxRef.current || stageRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const headCenterX = rect.left + rect.width * 0.5;
      const headCenterY = rect.top + rect.height * 0.145;
      const radiusX = Math.max(175, window.innerWidth * 0.24);
      const radiusY = Math.max(145, window.innerHeight * 0.24);

      const dx = clientX - headCenterX;
      const dy = clientY - headCenterY;
      const nx = Math.tanh(dx / radiusX);
      const ny = Math.tanh(dy / radiusY);

      // Proximity factor (0..1) measuring how close cursor is to the robot's chamber for subtle arm reach
      const bodyCenterX = rect.left + rect.width * 0.5;
      const bodyCenterY = rect.top + rect.height * 0.44;
      const normDist = Math.hypot(
        (clientX - bodyCenterX) / Math.max(220, rect.width * 1.15),
        (clientY - bodyCenterY) / Math.max(220, rect.height * 0.95),
      );
      const prox = Math.max(0, 1 - Math.min(1, normDist));

      const ms = motionStateRef.current;
      ms.cursorX = nx;
      ms.cursorY = ny;
      ms.proximity = prox;
      ms.cursorActive = true;
      ms.lastCursorAt = performance.now();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      updateFromClient(e.clientX, e.clientY);
    };

    const onMouseMove = (e: MouseEvent) => {
      updateFromClient(e.clientX, e.clientY);
    };

    const onPointerLeave = () => {
      const ms = motionStateRef.current;
      ms.cursorActive = false;
      ms.cursorX = 0;
      ms.cursorY = 0;
      ms.proximity = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('blur', onPointerLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
    };
  }, [hasFinePointer, inView, reducedMotion]);

  // 60fps spring & hierarchical joint articulation loop
  useEffect(() => {
    const resetJoints = () => {
      if (torsoLayerRef.current) torsoLayerRef.current.style.transform = 'translate3d(0,0,0)';
      if (legsLayerRef.current) legsLayerRef.current.style.transform = 'translate3d(0,0,0)';
      if (headLayerRef.current) headLayerRef.current.style.transform = 'translate3d(0,0,10px)';
      if (visorSheenRef.current) visorSheenRef.current.setAttribute('transform', 'translate(0, 0)');
      if (eyesRef.current) eyesRef.current.setAttribute('transform', 'translate(0, 0)');
      if (eyeBlinkRef.current) eyeBlinkRef.current.setAttribute('transform', 'scale(1, 1)');
      if (leftShoulderRef.current) leftShoulderRef.current.style.transform = 'translate3d(0,0,6px) rotateZ(18deg)';
      if (leftElbowRef.current) leftElbowRef.current.style.transform = 'rotateX(36deg) rotateZ(14deg)';
      if (leftWristRef.current) leftWristRef.current.style.transform = 'rotateY(10deg) rotateZ(0deg)';
      if (rightShoulderRef.current) rightShoulderRef.current.style.transform = 'translate3d(0,0,6px) rotateZ(-18deg)';
      if (rightElbowRef.current) rightElbowRef.current.style.transform = 'rotateX(36deg) rotateZ(-14deg)';
      if (rightWristRef.current) rightWristRef.current.style.transform = 'rotateY(-10deg) rotateZ(0deg)';
      if (haloRef.current) haloRef.current.style.transform = 'translate3d(0,0,0) scale(1)';
    };

    if (reducedMotion) {
      resetJoints();
      return;
    }

    if (!inView) return;

    let rafId = 0;
    let lastNow = performance.now();
    const startNow = lastNow;
    const isCompact = variant === 'compact';
    const tempo = STATE_AURA[state]?.gestureTempo ?? 1;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const elapsed = (now - startNow) / 1000;
      const ms = motionStateRef.current;

      // Determine cursor vs autonomous idle look-around blend
      const cursorDriving = hasFinePointer && ms.cursorActive && now - ms.lastCursorAt <= 2500;
      const desiredIdle = cursorDriving ? 0 : 1;
      ms.idleBlend += (desiredIdle - ms.idleBlend) * (1 - Math.exp(-3.4 * dt));

      const idleHead = sampleIdleHeadLook(elapsed);
      const targetX = ms.cursorX * (1 - ms.idleBlend) + idleHead.x * ms.idleBlend;
      const targetY = ms.cursorY * (1 - ms.idleBlend) + idleHead.y * ms.idleBlend;

      // Critically damped spring for head & proximity
      const stiffness = cursorDriving ? 64 : 24;
      const damping = cursorDriving ? 14.2 : 9.2;
      const ax = (targetX - ms.curX) * stiffness - ms.vx * damping;
      const ay = (targetY - ms.curY) * stiffness - ms.vy * damping;
      ms.vx += ax * dt;
      ms.vy += ay * dt;
      ms.curX += ms.vx * dt;
      ms.curY += ms.vy * dt;

      const targetProx = cursorDriving ? ms.proximity : 0;
      ms.curProx += (targetProx - ms.curProx) * (1 - Math.exp(-4.5 * dt));

      if (ms.pulseBoost > 0.001) {
        ms.pulseBoost *= Math.exp(-3.0 * dt);
      } else {
        ms.pulseBoost = 0;
      }

      const nx = ms.curX;
      const ny = ms.curY;
      const scaleMul = isCompact ? 0.55 : 1;

      // Natural breathing & upper-torso sway (independent from planted feet/legs)
      const breathPhase = elapsed * 1.18 * tempo;
      const breathY = Math.sin(breathPhase) * (isCompact ? 1.5 : 3.0);
      const torsoSwayZ = Math.sin(elapsed * 0.54) * 1.6 + nx * 1.8;
      const torsoPitchX = Math.cos(breathPhase) * 1.2 - ny * 2.2;
      const torsoYawY = nx * 5.2 + Math.sin(elapsed * 0.42) * 1.8;

      if (legsLayerRef.current) {
        legsLayerRef.current.style.transform = `translate3d(${(nx * 1.2).toFixed(2)}px, ${(breathY * 0.12).toFixed(2)}px, 0)`;
      }

      if (torsoLayerRef.current) {
        torsoLayerRef.current.style.transform = `translate3d(${(nx * 2.6 * scaleMul).toFixed(2)}px, ${(breathY * 0.85).toFixed(2)}px, 0) rotateX(${torsoPitchX.toFixed(2)}deg) rotateY(${torsoYawY.toFixed(2)}deg) rotateZ(${torsoSwayZ.toFixed(2)}deg)`;
      }

      // Articulated Head: whole head rotates/tilts clearly up/down/left/right around neck pivot
      if (headLayerRef.current) {
        const hx = nx * 7.5 * scaleMul;
        const hy = ny * 5.5 * scaleMul - ms.pulseBoost * 2.0;
        const hYawY = nx * 26;
        const hPitchX = -ny * 20 + ms.pulseBoost * 2.5;
        const hRollZ = nx * 4.5 - nx * ny * 1.4 + Math.sin(elapsed * 0.65) * 1.1;
        headLayerRef.current.style.transform = `translate3d(${hx.toFixed(2)}px, ${hy.toFixed(2)}px, 14px) rotateX(${hPitchX.toFixed(2)}deg) rotateY(${hYawY.toFixed(2)}deg) rotateZ(${hRollZ.toFixed(2)}deg)`;
      }

      // Reflective Visor Sheen + Glowing Purple Eyes shift cleanly across curved faceplate
      if (visorSheenRef.current) {
        visorSheenRef.current.setAttribute(
          'transform',
          `translate(${(-nx * 7.5).toFixed(2)}, ${(-ny * 5.0).toFixed(2)})`,
        );
      }
      if (eyesRef.current) {
        eyesRef.current.setAttribute(
          'transform',
          `translate(${(nx * 6.8).toFixed(2)}, ${(ny * 4.8).toFixed(2)})`,
        );
      }

      if (eyeBlinkRef.current) {
        if (ms.blinkProgress < 0 && elapsed >= ms.nextBlinkAt) {
          ms.blinkProgress = 0;
        }
        if (ms.blinkProgress >= 0) {
          ms.blinkProgress += dt / 0.16;
          if (ms.blinkProgress >= 1) {
            ms.blinkProgress = -1;
            ms.nextBlinkAt = elapsed + 4.3 + (Math.sin(elapsed * 3.1) + 1) * 1.1;
            eyeBlinkRef.current.setAttribute('transform', 'translate(0, 0)');
          } else {
            const sy = 1 - Math.sin(ms.blinkProgress * Math.PI) * 0.88;
            eyeBlinkRef.current.setAttribute(
              'transform',
              `translate(180, 56) scale(1, ${sy.toFixed(3)}) translate(-180, -56)`,
            );
          }
        }
      }

      // Continuous Articulated Arms, Elbows, Wrists & Fingers + subtle cursor reach on closer side
      const reachLeft = ms.curProx * Math.max(0, -nx); // cursor on left side
      const reachRight = ms.curProx * Math.max(0, nx); // cursor on right side

      const leftG = sampleArmGesture(elapsed, 'left', tempo);
      const lAbduct = leftG.abductDeg + reachLeft * 18 + ms.pulseBoost * 6;
      const lLiftX = leftG.shoulderLiftXDeg + reachLeft * 14 - ny * reachLeft * 8;
      const lElbowX = leftG.elbowFlexXDeg + reachLeft * 16;
      const lElbowZ = leftG.elbowSweepZDeg + reachLeft * 8;
      const lWristY = leftG.wristRollYDeg + reachLeft * 20;
      const lWristZ = leftG.wristTiltZDeg + reachLeft * 10;
      const lCurl = Math.max(0.06, leftG.fingerCurl - reachLeft * 0.25);

      if (leftShoulderRef.current) {
        leftShoulderRef.current.style.transform = `translate3d(0, 0, 6px) rotateX(${lLiftX.toFixed(2)}deg) rotateY(${(-reachLeft * 8).toFixed(2)}deg) rotateZ(${lAbduct.toFixed(2)}deg)`;
      }
      if (leftElbowRef.current) {
        leftElbowRef.current.style.transform = `rotateX(${lElbowX.toFixed(2)}deg) rotateZ(${(-lElbowZ).toFixed(2)}deg)`;
      }
      if (leftWristRef.current) {
        leftWristRef.current.style.transform = `rotateY(${lWristY.toFixed(2)}deg) rotateZ(${lWristZ.toFixed(2)}deg)`;
      }
      if (leftThumbRef.current) {
        leftThumbRef.current.setAttribute(
          'transform',
          `rotate(${(-14 + lCurl * 26).toFixed(2)} 112 298)`,
        );
      }
      if (leftFingersUpperRef.current) {
        const lSpreadX = (0.94 + leftG.fingerSpread * 0.16).toFixed(3);
        const lCurlY = (1 - lCurl * 0.34).toFixed(3);
        leftFingersUpperRef.current.setAttribute(
          'transform',
          `translate(104, 314) scale(${lSpreadX}, ${lCurlY}) translate(-104, -314)`,
        );
      }
      if (leftFingersLowerRef.current) {
        const lSpreadX2 = (0.94 + leftG.fingerSpread * 0.18).toFixed(3);
        const lCurlY2 = (1 - lCurl * 0.28).toFixed(3);
        leftFingersLowerRef.current.setAttribute(
          'transform',
          `translate(104, 314) scale(${lSpreadX2}, ${lCurlY2}) translate(-104, -314)`,
        );
      }

      const rightG = sampleArmGesture(elapsed, 'right', tempo);
      const rAbduct = rightG.abductDeg + reachRight * 18 + ms.pulseBoost * 6;
      const rLiftX = rightG.shoulderLiftXDeg + reachRight * 14 - ny * reachRight * 8;
      const rElbowX = rightG.elbowFlexXDeg + reachRight * 16;
      const rElbowZ = rightG.elbowSweepZDeg + reachRight * 8;
      const rWristY = rightG.wristRollYDeg + reachRight * 20;
      const rWristZ = rightG.wristTiltZDeg + reachRight * 10;
      const rCurl = Math.max(0.06, rightG.fingerCurl - reachRight * 0.25);

      if (rightShoulderRef.current) {
        rightShoulderRef.current.style.transform = `translate3d(0, 0, 6px) rotateX(${rLiftX.toFixed(2)}deg) rotateY(${(reachRight * 8).toFixed(2)}deg) rotateZ(${(-rAbduct).toFixed(2)}deg)`;
      }
      if (rightElbowRef.current) {
        rightElbowRef.current.style.transform = `rotateX(${rElbowX.toFixed(2)}deg) rotateZ(${rElbowZ.toFixed(2)}deg)`;
      }
      if (rightWristRef.current) {
        rightWristRef.current.style.transform = `rotateY(${(-rWristY).toFixed(2)}deg) rotateZ(${(-rWristZ).toFixed(2)}deg)`;
      }
      if (rightThumbRef.current) {
        rightThumbRef.current.setAttribute(
          'transform',
          `rotate(${(14 - rCurl * 26).toFixed(2)} 248 298)`,
        );
      }
      if (rightFingersUpperRef.current) {
        const rSpreadX = (0.94 + rightG.fingerSpread * 0.16).toFixed(3);
        const rCurlY = (1 - rCurl * 0.34).toFixed(3);
        rightFingersUpperRef.current.setAttribute(
          'transform',
          `translate(256, 314) scale(${rSpreadX}, ${rCurlY}) translate(-256, -314)`,
        );
      }
      if (rightFingersLowerRef.current) {
        const rSpreadX2 = (0.94 + rightG.fingerSpread * 0.18).toFixed(3);
        const rCurlY2 = (1 - rCurl * 0.28).toFixed(3);
        rightFingersLowerRef.current.setAttribute(
          'transform',
          `translate(256, 314) scale(${rSpreadX2}, ${rCurlY2}) translate(-256, -314)`,
        );
      }

      if (haloRef.current) {
        const bx = -nx * 10 * scaleMul;
        const by = -ny * 8 * scaleMul;
        const s = 1 + Math.sin(elapsed * 1.05) * 0.025 + ms.pulseBoost * 0.035;
        haloRef.current.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0) scale(${s.toFixed(3)})`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [hasFinePointer, inView, reducedMotion, state, variant]);

  const aura = STATE_AURA[state] || STATE_AURA.idle;
  const focusTint = FOCUS_TINTS[Math.abs(focusIndex) % FOCUS_TINTS.length];
  const shouldAnimate = inView && !reducedMotion;

  const heightClass =
    variant === 'compact'
      ? 'h-[210px]'
      : variant === 'hero'
        ? 'h-[400px] sm:h-[470px] lg:h-[520px]'
        : 'h-[370px] sm:h-[430px] lg:h-[480px]';

  // Scoped SVG gradient defs per layer so zero duplicate DOM IDs exist across nested 3D SVGs
  const gUrl = (baseId: string, part: string) => `url(#${baseId}-${part})`;
  const renderSharedDefs = (part: string) => (
    <defs>
      {/* Glossy obsidian armor base with deep purple shadow */}
      <linearGradient id={`${idObsidian}-${part}`} x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stopColor="#1B1330" />
        <stop offset="28%" stopColor="#090711" />
        <stop offset="68%" stopColor="#030206" />
        <stop offset="100%" stopColor="#140D24" />
      </linearGradient>

      {/* Deep obsidian sculpted chest carapace */}
      <radialGradient id={`${idChest}-${part}`} cx="46%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#261A42" />
        <stop offset="32%" stopColor="#0B0814" />
        <stop offset="76%" stopColor="#020105" />
        <stop offset="100%" stopColor="#18102C" />
      </radialGradient>

      {/* Sleek curved chrome-purple glossy visor shell */}
      <radialGradient id={`${idVisor}-${part}`} cx="42%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#3B2366" />
        <stop offset="28%" stopColor="#10091E" />
        <stop offset="68%" stopColor="#030207" />
        <stop offset="92%" stopColor="#160D2A" />
        <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.45" />
      </radialGradient>

      {/* Left studio specular reflection ribbon (chrome white -> lavender -> purple fade) */}
      <linearGradient id={`${idSpecLeft}-${part}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
        <stop offset="24%" stopColor="#E9D5FF" stopOpacity="0.65" />
        <stop offset="56%" stopColor="#9333EA" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#090514" stopOpacity="0" />
      </linearGradient>

      {/* Right secondary violet rim highlight */}
      <linearGradient id={`${idSpecRight}-${part}`} x1="1" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#D8B4FE" stopOpacity="0.72" />
        <stop offset="34%" stopColor="#7C3AED" stopOpacity="0.34" />
        <stop offset="100%" stopColor="#05030A" stopOpacity="0" />
      </linearGradient>

      {/* Crisp purple rim outline */}
      <linearGradient id={`${idRimPurple}-${part}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#C4B5FD" stopOpacity="0.68" />
        <stop offset="50%" stopColor="#7C3AED" stopOpacity="0.34" />
        <stop offset="100%" stopColor="#E6C88A" stopOpacity="0.32" />
      </linearGradient>

      {/* Machined joint piston titanium-dark steel */}
      <linearGradient id={`${idMetalJoint}-${part}`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#07050D" />
        <stop offset="28%" stopColor="#4C3872" />
        <stop offset="50%" stopColor="#D8CCF0" />
        <stop offset="72%" stopColor="#261B3E" />
        <stop offset="100%" stopColor="#050409" />
      </linearGradient>

      {/* Fine warm gold seam accent */}
      <linearGradient id={`${idGoldSeam}-${part}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#E6C88A" stopOpacity="0.15" />
        <stop offset="50%" stopColor="#E6C88A" stopOpacity="0.78" />
        <stop offset="100%" stopColor="#E6C88A" stopOpacity="0.15" />
      </linearGradient>
    </defs>
  );

  return (
    <div
      ref={stageRef}
      data-robot-tracking={shouldAnimate ? (hasFinePointer ? 'cursor-and-idle' : 'idle') : 'paused'}
      className={`relative w-full ${heightClass} flex items-center justify-center overflow-hidden select-none ov-perspective ${className}`}
      aria-label="ORVENTRA AI sleek glossy black and purple articulated humanoid assistant"
    >
      {/* Muted deep purple + gold chamber aura behind robot */}
      <div
        ref={haloRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 blur-xl will-change-transform transition-opacity duration-500"
        style={{
          opacity: containerHovered ? 0.92 : 0.72,
          background: `radial-gradient(circle at 50% 42%, ${aura.rim} 0%, ${focusTint} 34%, rgba(36, 12, 84, 0.14) 60%, transparent 80%)`,
        }}
      />

      {/* Dark sci-fi chamber circular halo rings behind humanoid */}
      {variant !== 'compact' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div
            className={`w-[78%] max-w-[336px] aspect-square rounded-full border border-[#A855F7]/24 ov-arch-rotate ${
              !shouldAnimate ? 'ov-paused' : ''
            }`}
            style={{
              boxShadow: '0 0 40px -10px rgba(124, 58, 237, 0.34), inset 0 0 28px rgba(109, 40, 217, 0.14)',
            }}
          />
          <div
            className={`absolute w-[64%] max-w-[276px] aspect-square rounded-full border border-dashed border-[#E6C88A]/18 ov-arch-rotate-rev ${
              !shouldAnimate ? 'ov-paused' : ''
            }`}
          />
        </div>
      )}

      {/* Chamber floor hairline glow under boots */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 w-[58%] h-[2px] blur-[1px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${aura.gold}, ${aura.edge}, ${aura.gold}, transparent)`,
        }}
      />

      {/* Full-Body 3D Perspective Stage (aspect 360:480 keeps all limbs & proportions locked) */}
      <div
        ref={figureBoxRef}
        className="relative z-10 h-full max-w-full aspect-[360/480]"
        style={{ perspective: '920px', transformStyle: 'preserve-3d' }}
      >
        {/* LAYER 1: Lower Body / Pelvis / Thighs / Knees / Shins / Boots (planted subtly) */}
        <div
          ref={legsLayerRef}
          className="absolute inset-0 will-change-transform"
          style={{ transformOrigin: '50% 88%', transform: 'translate3d(0,0,0)' }}
        >
          <svg viewBox="0 0 360 480" className="w-full h-full pointer-events-none">
            {renderSharedDefs('legs')}
            {/* Ground shadow under boots */}
            <ellipse cx="180" cy="456" rx="74" ry="11" fill="rgba(109,40,217,0.22)" />
            <ellipse cx="180" cy="456" rx="52" ry="6" fill="rgba(230,200,138,0.14)" />

            {/* Pelvic mechanical cross-bar & hip joints */}
            <rect x="142" y="226" width="76" height="24" rx="8" fill="#07050D" stroke={gUrl(idRimPurple, 'legs')} strokeWidth="0.9" />
            <rect x="169" y="224" width="22" height="30" rx="6" fill={gUrl(idObsidian, 'legs')} stroke={gUrl(idGoldSeam, 'legs')} strokeWidth="0.8" />
            <circle cx="150" cy="244" r="11" fill={gUrl(idMetalJoint, 'legs')} />
            <circle cx="210" cy="244" r="11" fill={gUrl(idMetalJoint, 'legs')} />

            {/* Left Thigh */}
            <path
              d="M137 244 C133 272 135 308 142 332 L166 332 C170 304 170 272 164 244 Z"
              fill={gUrl(idObsidian, 'legs')}
              stroke={gUrl(idRimPurple, 'legs')}
              strokeWidth="0.9"
            />
            <path d="M139 252 C138 278 140 304 144 324" fill="none" stroke={gUrl(idSpecLeft, 'legs')} strokeWidth="3.2" strokeLinecap="round" />

            {/* Right Thigh */}
            <path
              d="M196 244 C190 272 190 304 194 332 L218 332 C225 308 227 272 223 244 Z"
              fill={gUrl(idObsidian, 'legs')}
              stroke={gUrl(idRimPurple, 'legs')}
              strokeWidth="0.9"
            />
            <path d="M220 252 C222 278 220 304 216 324" fill="none" stroke={gUrl(idSpecRight, 'legs')} strokeWidth="3" strokeLinecap="round" />

            {/* Left & Right Rotary Knee Hinges */}
            <rect x="142" y="328" width="24" height="20" rx="7" fill={gUrl(idMetalJoint, 'legs')} />
            <line x1="143" y1="338" x2="165" y2="338" stroke="#E6C88A" strokeOpacity="0.45" strokeWidth="0.8" />
            <rect x="194" y="328" width="24" height="20" rx="7" fill={gUrl(idMetalJoint, 'legs')} />
            <line x1="195" y1="338" x2="217" y2="338" stroke="#E6C88A" strokeOpacity="0.45" strokeWidth="0.8" />

            {/* Left Shin & Boot */}
            <path
              d="M141 346 C137 378 139 408 143 434 L163 434 C168 408 168 378 165 346 Z"
              fill={gUrl(idObsidian, 'legs')}
              stroke={gUrl(idRimPurple, 'legs')}
              strokeWidth="0.9"
            />
            <path d="M143 354 C141 380 142 405 145 426" fill="none" stroke={gUrl(idSpecLeft, 'legs')} strokeWidth="2.6" strokeLinecap="round" />
            <path
              d="M139 433 L165 433 L167 451 C167 455 157 457 146 457 C138 457 134 453 135 446 Z"
              fill={gUrl(idObsidian, 'legs')}
              stroke={gUrl(idRimPurple, 'legs')}
              strokeWidth="0.9"
            />
            <path d="M138 449 L163 449" stroke={gUrl(idGoldSeam, 'legs')} strokeWidth="1" strokeLinecap="round" />

            {/* Right Shin & Boot */}
            <path
              d="M195 346 C192 378 192 408 197 434 L217 434 C221 408 223 378 219 346 Z"
              fill={gUrl(idObsidian, 'legs')}
              stroke={gUrl(idRimPurple, 'legs')}
              strokeWidth="0.9"
            />
            <path d="M217 354 C219 380 218 405 215 426" fill="none" stroke={gUrl(idSpecRight, 'legs')} strokeWidth="2.6" strokeLinecap="round" />
            <path
              d="M195 433 L221 433 L225 446 C226 453 222 457 214 457 C203 457 193 455 193 451 Z"
              fill={gUrl(idObsidian, 'legs')}
              stroke={gUrl(idRimPurple, 'legs')}
              strokeWidth="0.9"
            />
            <path d="M197 449 L222 449" stroke={gUrl(idGoldSeam, 'legs')} strokeWidth="1" strokeLinecap="round" />
          </svg>
        </div>

        {/* LAYER 2: Upper Body Hierarchy (Waist/Torso + Nested Head + Nested Left/Right Multi-Joint Arms) */}
        <div
          ref={torsoLayerRef}
          className="absolute inset-0 will-change-transform"
          style={{
            transformOrigin: '50% 48%',
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Torso, Abdominal Core & Collar Assembly */}
          <svg
            viewBox="0 0 360 480"
            className="absolute inset-0 w-full h-full pointer-events-none"
            style={{ transform: 'translateZ(0px)' }}
          >
            {renderSharedDefs('torso')}
            {/* Articulated abdominal segmented waist */}
            <path
              d="M150 198 L210 198 L204 228 L156 228 Z"
              fill="#06040C"
              stroke={gUrl(idRimPurple, 'torso')}
              strokeWidth="0.85"
            />
            <line x1="154" y1="208" x2="206" y2="208" stroke="rgba(196,181,253,0.22)" strokeWidth="1" />
            <line x1="156" y1="218" x2="204" y2="218" stroke="rgba(230,200,138,0.26)" strokeWidth="0.9" />

            {/* Shoulder yoke / socket rings */}
            <circle cx="114" cy="128" r="14.5" fill={gUrl(idMetalJoint, 'torso')} />
            <circle cx="246" cy="128" r="14.5" fill={gUrl(idMetalJoint, 'torso')} />

            {/* Sculpted Glossy Obsidian Chest Carapace */}
            <path
              d="M122 118 Q180 106 238 118 C244 134 236 168 220 200 Q180 209 140 200 C124 168 116 134 122 118 Z"
              fill={gUrl(idChest, 'torso')}
              stroke={gUrl(idRimPurple, 'torso')}
              strokeWidth="1.05"
            />
            {/* Studio glossy specular arcs across left & right chest */}
            <path
              d="M126 125 C124 146 130 172 142 192"
              fill="none"
              stroke={gUrl(idSpecLeft, 'torso')}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M234 125 C236 146 230 172 218 192"
              fill="none"
              stroke={gUrl(idSpecRight, 'torso')}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            {/* Upper chest chrome-purple highlight + subtle gold sternal hairline */}
            <path
              d="M138 122 Q180 113 222 122"
              fill="none"
              stroke="rgba(233,213,255,0.45)"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line x1="180" y1="126" x2="180" y2="196" stroke={gUrl(idGoldSeam, 'torso')} strokeWidth="1" />
            {/* Collar neck socket */}
            <ellipse cx="180" cy="112" rx="18" ry="6.5" fill="#090613" stroke={gUrl(idGoldSeam, 'torso')} strokeWidth="0.9" />
          </svg>

          {/* NESTED LAYER 2A: Articulated Glossy Head Dome, Reflective Visor & Glowing Eyes */}
          <div
            ref={headLayerRef}
            className="absolute inset-0 will-change-transform"
            style={{
              transformOrigin: '50% 22%',
              transformStyle: 'preserve-3d',
              transform: 'translate3d(0,0,14px)',
            }}
          >
            <svg viewBox="0 0 360 480" className="w-full h-full pointer-events-none">
              {renderSharedDefs('head')}
              {/* Cylindrical gleaming neck actuator */}
              <rect x="169" y="88" width="22" height="23" rx="6" fill={gUrl(idMetalJoint, 'head')} />
              <line x1="170" y1="98" x2="190" y2="98" stroke="#E6C88A" strokeOpacity="0.65" strokeWidth="1" />

              {/* Sleek smooth featureless oval/teardrop obsidian helmet dome */}
              <path
                d="M180 20 C206 20 214 39 212 63 C210 83 197 96 180 97 C163 96 150 83 148 63 C146 39 154 20 180 20 Z"
                fill={gUrl(idVisor, 'head')}
                stroke={gUrl(idRimPurple, 'head')}
                strokeWidth="1.25"
              />

              {/* Subtle gold crown-to-brow accent thread */}
              <path
                d="M180 21 L180 35"
                fill="none"
                stroke="#E6C88A"
                strokeOpacity="0.55"
                strokeWidth="1.1"
                strokeLinecap="round"
              />

              {/* Dynamic Shifting Specular Visor Reflections (wraps smoothly with head angle) */}
              <g ref={visorSheenRef}>
                {/* Left high-gloss temple crescent */}
                <path
                  d="M155 31 C150 43 150 61 155 77"
                  fill="none"
                  stroke={gUrl(idSpecLeft, 'head')}
                  strokeWidth="4.6"
                  strokeLinecap="round"
                />
                {/* Crown mirror flare */}
                <ellipse cx="169" cy="29" rx="14" ry="4.5" fill="rgba(243,232,255,0.48)" />
                {/* Right purple edge gloss */}
                <path
                  d="M206 34 C209 48 208 66 202 80"
                  fill="none"
                  stroke={gUrl(idSpecRight, 'head')}
                  strokeWidth="3.4"
                  strokeLinecap="round"
                />
                {/* Chin bottom rim reflection */}
                <path
                  d="M167 90 Q180 95 193 90"
                  fill="none"
                  stroke="rgba(192,132,252,0.48)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>

              {/* Glowing Purple Optic Visor Eyes + Micro-Blink (follow gaze cleanly inside dark faceplate) */}
              <g ref={eyesRef}>
                <g ref={eyeBlinkRef}>
                  <ellipse cx="180" cy="56" rx="20" ry="7" fill={aura.eyeGlow} opacity="0.22" />
                  <ellipse cx="169.5" cy="56" rx="5.2" ry="2.2" fill={aura.eyeGlow} opacity="0.6" />
                  <ellipse cx="169.5" cy="56" rx="4.2" ry="1.6" fill={aura.eyeCore} />
                  <ellipse cx="190.5" cy="56" rx="5.2" ry="2.2" fill={aura.eyeGlow} opacity="0.6" />
                  <ellipse cx="190.5" cy="56" rx="4.2" ry="1.6" fill={aura.eyeCore} />
                </g>
              </g>
            </svg>
          </div>

          {/* NESTED LAYER 2B: LEFT ARM CHAIN (Shoulder -> Upper Arm -> Elbow -> Forearm -> Wrist -> Hand/Fingers) */}
          <div
            ref={leftShoulderRef}
            className="absolute inset-0 will-change-transform"
            style={{
              transformOrigin: '31.67% 26.67%',
              transformStyle: 'preserve-3d',
              transform: 'translate3d(0,0,6px) rotateZ(18deg)',
            }}
          >
            {/* Left Upper Arm SVG */}
            <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
              {renderSharedDefs('lu')}
              <path
                d="M100 124 C95 148 94 184 97 210 L114 210 C121 184 126 148 124 126 C118 117 104 117 100 124 Z"
                fill={gUrl(idObsidian, 'lu')}
                stroke={gUrl(idRimPurple, 'lu')}
                strokeWidth="0.95"
              />
              <path
                d="M101 131 C97 154 97 178 100 202"
                fill="none"
                stroke={gUrl(idSpecLeft, 'lu')}
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              <circle cx="104" cy="212" r="10.5" fill={gUrl(idMetalJoint, 'lu')} />
              <circle cx="104" cy="212" r="6" fill="none" stroke="#E6C88A" strokeOpacity="0.48" strokeWidth="0.8" />
            </svg>

            {/* Left Elbow + Forearm (child of Shoulder) */}
            <div
              ref={leftElbowRef}
              className="absolute inset-0 will-change-transform"
              style={{
                transformOrigin: '28.89% 44.17%',
                transformStyle: 'preserve-3d',
                transform: 'rotateX(36deg) rotateZ(-14deg)',
              }}
            >
              <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
                {renderSharedDefs('lf')}
                <path
                  d="M95 212 C92 238 94 268 98 292 L111 292 C116 268 117 238 113 212 Z"
                  fill={gUrl(idObsidian, 'lf')}
                  stroke={gUrl(idRimPurple, 'lf')}
                  strokeWidth="0.95"
                />
                <path
                  d="M97 220 C95 244 96 268 99 286"
                  fill="none"
                  stroke={gUrl(idSpecLeft, 'lf')}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <rect x="97.5" y="289" width="13.5" height="7" rx="3" fill={gUrl(idMetalJoint, 'lf')} />
                <line x1="98" y1="292.5" x2="111" y2="292.5" stroke="#E6C88A" strokeOpacity="0.6" strokeWidth="0.8" />
              </svg>

              {/* Left Wrist + Articulated Palm & 5 Fingers (child of Forearm) */}
              <div
                ref={leftWristRef}
                className="absolute inset-0 will-change-transform"
                style={{
                  transformOrigin: '28.89% 61.25%',
                  transformStyle: 'preserve-3d',
                  transform: 'rotateY(10deg)',
                }}
              >
                <svg viewBox="0 0 360 480" className="w-full h-full pointer-events-none">
                  {renderSharedDefs('lh')}
                  <circle cx="104" cy="296" r="5" fill={gUrl(idMetalJoint, 'lh')} />
                  <path
                    d="M97 297 L112 297 L113 313 Q104.5 316 96 313 Z"
                    fill={gUrl(idObsidian, 'lh')}
                    stroke={gUrl(idRimPurple, 'lh')}
                    strokeWidth="0.85"
                  />
                  <g ref={leftThumbRef}>
                    <path
                      d="M111 299 L118 308 L116 316"
                      fill="none"
                      stroke="#1D1336"
                      strokeWidth="3.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M111 299 L118 308 L116 316"
                      fill="none"
                      stroke="#C4B5FD"
                      strokeOpacity="0.55"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </g>
                  <g ref={leftFingersLowerRef}>
                    <line x1="97" y1="313" x2="94" y2="328" stroke="#18102B" strokeWidth="2.8" strokeLinecap="round" />
                    <line x1="97" y1="313" x2="94" y2="328" stroke="#A855F7" strokeOpacity="0.55" strokeWidth="1" strokeLinecap="round" />
                    <line x1="101.5" y1="314" x2="100" y2="332" stroke="#18102B" strokeWidth="3" strokeLinecap="round" />
                    <line x1="101.5" y1="314" x2="100" y2="332" stroke="#E9D5FF" strokeOpacity="0.65" strokeWidth="1" strokeLinecap="round" />
                  </g>
                  <g ref={leftFingersUpperRef}>
                    <line x1="106" y1="314" x2="106" y2="333" stroke="#18102B" strokeWidth="3" strokeLinecap="round" />
                    <line x1="106" y1="314" x2="106" y2="333" stroke="#E9D5FF" strokeOpacity="0.72" strokeWidth="1" strokeLinecap="round" />
                    <line x1="110.5" y1="313" x2="112" y2="329" stroke="#18102B" strokeWidth="2.8" strokeLinecap="round" />
                    <line x1="110.5" y1="313" x2="112" y2="329" stroke="#C4B5FD" strokeOpacity="0.6" strokeWidth="1" strokeLinecap="round" />
                  </g>
                </svg>
              </div>
            </div>
          </div>

          {/* NESTED LAYER 2C: RIGHT ARM CHAIN (Shoulder -> Upper Arm -> Elbow -> Forearm -> Wrist -> Hand/Fingers) */}
          <div
            ref={rightShoulderRef}
            className="absolute inset-0 will-change-transform"
            style={{
              transformOrigin: '68.33% 26.67%',
              transformStyle: 'preserve-3d',
              transform: 'translate3d(0,0,6px) rotateZ(-18deg)',
            }}
          >
            {/* Right Upper Arm SVG */}
            <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
              {renderSharedDefs('ru')}
              <path
                d="M260 124 C265 148 266 184 263 210 L246 210 C239 184 234 148 236 126 C242 117 256 117 260 124 Z"
                fill={gUrl(idObsidian, 'ru')}
                stroke={gUrl(idRimPurple, 'ru')}
                strokeWidth="0.95"
              />
              <path
                d="M259 131 C263 154 263 178 260 202"
                fill="none"
                stroke={gUrl(idSpecRight, 'ru')}
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              <circle cx="256" cy="212" r="10.5" fill={gUrl(idMetalJoint, 'ru')} />
              <circle cx="256" cy="212" r="6" fill="none" stroke="#E6C88A" strokeOpacity="0.48" strokeWidth="0.8" />
            </svg>

            {/* Right Elbow + Forearm (child of Shoulder) */}
            <div
              ref={rightElbowRef}
              className="absolute inset-0 will-change-transform"
              style={{
                transformOrigin: '71.11% 44.17%',
                transformStyle: 'preserve-3d',
                transform: 'rotateX(36deg) rotateZ(14deg)',
              }}
            >
              <svg viewBox="0 0 360 480" className="absolute inset-0 w-full h-full pointer-events-none">
                {renderSharedDefs('rf')}
                <path
                  d="M265 212 C268 238 266 268 262 292 L249 292 C244 268 243 238 247 212 Z"
                  fill={gUrl(idObsidian, 'rf')}
                  stroke={gUrl(idRimPurple, 'rf')}
                  strokeWidth="0.95"
                />
                <path
                  d="M263 220 C265 244 264 268 261 286"
                  fill="none"
                  stroke={gUrl(idSpecRight, 'rf')}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <rect x="249" y="289" width="13.5" height="7" rx="3" fill={gUrl(idMetalJoint, 'rf')} />
                <line x1="249" y1="292.5" x2="262" y2="292.5" stroke="#E6C88A" strokeOpacity="0.6" strokeWidth="0.8" />
              </svg>

              {/* Right Wrist + Articulated Palm & 5 Fingers (child of Forearm) */}
              <div
                ref={rightWristRef}
                className="absolute inset-0 will-change-transform"
                style={{
                  transformOrigin: '71.11% 61.25%',
                  transformStyle: 'preserve-3d',
                  transform: 'rotateY(-10deg)',
                }}
              >
                <svg viewBox="0 0 360 480" className="w-full h-full pointer-events-none">
                  {renderSharedDefs('rh')}
                  <circle cx="256" cy="296" r="5" fill={gUrl(idMetalJoint, 'rh')} />
                  <path
                    d="M248 297 L263 297 L264 313 Q255.5 316 247 313 Z"
                    fill={gUrl(idObsidian, 'rh')}
                    stroke={gUrl(idRimPurple, 'rh')}
                    strokeWidth="0.85"
                  />
                  <g ref={rightThumbRef}>
                    <path
                      d="M249 299 L242 308 L244 316"
                      fill="none"
                      stroke="#1D1336"
                      strokeWidth="3.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M249 299 L242 308 L244 316"
                      fill="none"
                      stroke="#C4B5FD"
                      strokeOpacity="0.55"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </g>
                  <g ref={rightFingersLowerRef}>
                    <line x1="263" y1="313" x2="266" y2="328" stroke="#18102B" strokeWidth="2.8" strokeLinecap="round" />
                    <line x1="263" y1="313" x2="266" y2="328" stroke="#A855F7" strokeOpacity="0.55" strokeWidth="1" strokeLinecap="round" />
                    <line x1="258.5" y1="314" x2="260" y2="332" stroke="#18102B" strokeWidth="3" strokeLinecap="round" />
                    <line x1="258.5" y1="314" x2="260" y2="332" stroke="#E9D5FF" strokeOpacity="0.65" strokeWidth="1" strokeLinecap="round" />
                  </g>
                  <g ref={rightFingersUpperRef}>
                    <line x1="254" y1="314" x2="254" y2="333" stroke="#18102B" strokeWidth="3" strokeLinecap="round" />
                    <line x1="254" y1="314" x2="254" y2="333" stroke="#E9D5FF" strokeOpacity="0.72" strokeWidth="1" strokeLinecap="round" />
                    <line x1="249.5" y1="313" x2="248" y2="329" stroke="#18102B" strokeWidth="2.8" strokeLinecap="round" />
                    <line x1="249.5" y1="313" x2="248" y2="329" stroke="#C4B5FD" strokeOpacity="0.6" strokeWidth="1" strokeLinecap="round" />
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
