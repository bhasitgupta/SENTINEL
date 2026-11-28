import type * as ThreeNS from 'three';

export type OrbMode = 'idle' | 'listening' | 'thinking' | 'speaking' | 'high' | 'medium' | 'low';

type Three = typeof ThreeNS;

/** Colour pairs per mode: brand burgundy/white for the conversation, risk colours for verdicts. */
const PALETTE: Record<OrbMode, [string, string]> = {
  idle: ['#6d001a', '#e4566f'],
  listening: ['#b0153d', '#ffffff'],
  thinking: ['#6d001a', '#ffd3dc'],
  speaking: ['#8a0a2a', '#ffb3c1'],
  high: ['#b3001b', '#ff5a66'],
  medium: ['#a85a00', '#f6b343'],
  low: ['#0f7b4a', '#4ade80'],
};

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uLevel;
  uniform float uPixelRatio;
  attribute float aRand;
  varying float vMix;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float n = sin(p.x * 3.1 + uTime * 0.9) * sin(p.y * 3.5 + uTime * 1.1) * sin(p.z * 2.7 + uTime * 0.7);
    float wave = sin(p.y * 8.0 - uTime * 3.0) * uLevel * 0.08;
    p *= 1.0 + n * (0.07 + uLevel * 0.32) + wave + aRand * 0.025;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (1.6 + aRand * 2.2 + uLevel * 2.5) * uPixelRatio * (4.0 / -mv.z);
    vMix = clamp(n * 0.5 + 0.5 + uLevel * 0.3, 0.0, 1.0);
    vAlpha = 0.45 + aRand * 0.55;
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vMix;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    gl_FragColor = vec4(mix(uColorA, uColorB, vMix), a);
  }
`;

export interface OrbScene {
  setMode(mode: OrbMode): void;
  dispose(): void;
}

export function createOrbScene(
  THREE: Three,
  canvas: HTMLCanvasElement,
  opts: { reduceMotion: boolean; getLevel: () => number },
): OrbScene | null {
  let renderer: ThreeNS.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'low-power',
    });
  } catch {
    return null;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
  camera.position.z = 4.4;

  // Fibonacci sphere of particles; fewer on low-end devices.
  const count = (navigator.hardwareConcurrency ?? 4) <= 4 ? 1400 : 2600;
  const positions = new Float32Array(count * 3);
  const rands = new Float32Array(count);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    positions[i * 3] = Math.cos(th) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(th) * r;
    rands[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rands, 1));

  const [a0, b0] = PALETTE.idle;
  const uniforms = {
    uTime: { value: 0 },
    uLevel: { value: 0 },
    uPixelRatio: { value: dpr },
    uColorA: { value: new THREE.Color(a0) },
    uColorB: { value: new THREE.Color(b0) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);

  // Thin halo rings for structure.
  const ringGeo = new THREE.TorusGeometry(1.42, 0.004, 8, 160);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#e4566f'),
    transparent: true,
    opacity: 0.35,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2.3;
  scene.add(ring);
  const ring2 = new THREE.Mesh(ringGeo, ringMat);
  ring2.rotation.x = Math.PI / 1.8;
  ring2.rotation.y = Math.PI / 5;
  ring2.scale.setScalar(1.12);
  scene.add(ring2);

  let mode: OrbMode = 'idle';
  const targetA = new THREE.Color(a0);
  const targetB = new THREE.Color(b0);
  let level = 0;
  let raf = 0;
  let running = false;
  let visible = true;
  const clock = new THREE.Clock();

  const resize = (): void => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const frame = (): void => {
    const t = clock.getElapsedTime();
    const target =
      mode === 'listening'
        ? opts.getLevel()
        : mode === 'speaking'
          ? 0.28 + Math.sin(t * 7) * 0.12 + Math.sin(t * 13) * 0.06
          : mode === 'thinking'
            ? 0.12 + Math.sin(t * 2.5) * 0.06
            : 0.04;
    level += (target - level) * 0.15;
    uniforms.uTime.value = t;
    uniforms.uLevel.value = level;
    uniforms.uColorA.value.lerp(targetA, 0.05);
    uniforms.uColorB.value.lerp(targetB, 0.05);
    ringMat.color.lerp(targetB, 0.05);
    const spin = mode === 'thinking' ? 0.012 : 0.0025 + level * 0.01;
    points.rotation.y += spin;
    points.rotation.x = Math.sin(t * 0.2) * 0.2;
    ring.rotation.z += 0.002 + level * 0.01;
    ring2.rotation.z -= 0.0015 + level * 0.008;
    renderer.render(scene, camera);
  };

  const loop = (): void => {
    frame();
    raf = requestAnimationFrame(loop);
  };
  const play = (): void => {
    if (running || opts.reduceMotion || !visible || document.hidden) return;
    running = true;
    raf = requestAnimationFrame(loop);
  };
  const pause = (): void => {
    running = false;
    cancelAnimationFrame(raf);
  };

  const ro = new ResizeObserver(() => {
    resize();
    if (!running) frame();
  });
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    visible = Boolean(e?.isIntersecting);
    if (visible) play();
    else pause();
  });
  io.observe(canvas);
  const onVis = (): void => (document.hidden ? pause() : play());
  document.addEventListener('visibilitychange', onVis);

  resize();
  frame();
  play();

  return {
    setMode(m: OrbMode): void {
      mode = m;
      const [a, b] = PALETTE[m];
      targetA.set(a);
      targetB.set(b);
      if (opts.reduceMotion) {
        uniforms.uColorA.value.copy(targetA);
        uniforms.uColorB.value.copy(targetB);
        ringMat.color.copy(targetB);
        frame();
      }
    },
    dispose(): void {
      pause();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      geo.dispose();
      mat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
    },
  };
}
