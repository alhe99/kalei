"use client";

import { Component, type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import type { BloomEffect, ChromaticAberrationEffect } from "postprocessing";
import { BACKDROP_FRAG, BURST_FRAG, BURST_VERT, FULLSCREEN_VERT, SHARD_FRAG, SHARD_VERT } from "./shaders";

export type Arrival = { id: string; url: string; color: string };

// Estado compartido de efectos: lo escriben las animaciones y lo leen backdrop y post, sin re-renders de React.
type Fx = { pulse: number; energy: number; energyTarget: number; aberration: number; bloom: number; tint: THREE.Color };
type FxRef = RefObject<Fx>;

const PALETTE = ["#FF3D7F", "#FF9F1C", "#FFD23F", "#2EC4B6", "#3A86FF", "#8338EC"];
const WHITE = new THREE.Color("#ffffff");

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Cache chico de texturas por URL; las fotos de Supabase vienen con CORS abierto.
const loader = new THREE.TextureLoader();
loader.setCrossOrigin("anonymous");
const cache = new Map<string, Promise<THREE.Texture>>();
function loadTex(url: string) {
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
    while (cache.size > 10) {
      const [oldUrl, old] = cache.entries().next().value!;
      cache.delete(oldUrl);
      old.then((t) => t.dispose()).catch(() => {});
    }
  }
  return p;
}

function FxDriver({ fx }: { fx: FxRef }) {
  useFrame((_, dt) => {
    const f = fx.current;
    f.pulse *= Math.exp(-dt * 2.8);
    f.bloom *= Math.exp(-dt * 1.6);
    f.aberration *= Math.exp(-dt * 3.5);
    f.energy += (f.energyTarget - f.energy) * (1 - Math.exp(-dt * 2));
    if (f.energyTarget === 0) f.tint.lerp(WHITE, 1 - Math.exp(-dt * 0.5));
  });
  return null;
}

function Backdrop({ url, fx }: { url: string | null; fx: FxRef }) {
  const size = useThree((s) => s.size);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: BACKDROP_FRAG,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTexA: { value: null },
      uTexB: { value: null },
      uHasA: { value: 0 },
      uMix: { value: 0 },
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uEnergy: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uTint: { value: new THREE.Color("#ffffff") },
      uPal: { value: PALETTE.map((c) => new THREE.Color(c)) },
    },
  }), []);
  useEffect(() => () => mat.dispose(), [mat]);

  const st = useRef({ fading: false, time: 0 });
  useEffect(() => {
    if (!url) return;
    let alive = true;
    loadTex(url).then((t) => {
      if (!alive) return;
      const u = mat.uniforms;
      if (!u.uTexA.value) {
        u.uTexA.value = t;
        u.uHasA.value = 1;
      } else if (t !== u.uTexA.value) {
        if (st.current.fading) u.uTexA.value = u.uTexB.value;
        u.uTexB.value = t;
        u.uMix.value = 0;
        st.current.fading = true;
      }
    }).catch(() => {});
    return () => { alive = false; };
  }, [url, mat]);

  useFrame((_, dt) => {
    const u = mat.uniforms;
    const f = fx.current;
    st.current.time += dt * (1 + f.energy * 3);
    u.uTime.value = st.current.time;
    u.uPulse.value = f.pulse;
    u.uEnergy.value = f.energy;
    u.uTint.value.copy(f.tint);
    u.uRes.value.set(size.width, size.height);
    if (st.current.fading) {
      u.uMix.value = Math.min(1, u.uMix.value + dt / 1.6);
      if (u.uMix.value >= 1) {
        u.uTexA.value = u.uTexB.value;
        u.uMix.value = 0;
        st.current.fading = false;
      }
    }
  });

  return (
    <mesh frustumCulled={false} renderOrder={-1} material={mat}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

function buildShards(cols: number, rows: number) {
  const n = cols * rows * 2;
  const pos = new Float32Array(n * 9);
  const uv = new Float32Array(n * 6);
  const ctr = new Float32Array(n * 9);
  const rnd = new Float32Array(n * 12);
  let ti = 0;
  const push = (pts: [number, number][]) => {
    const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3 - 0.5;
    const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3 - 0.5;
    const r = [Math.random(), Math.random(), Math.random(), Math.random()];
    pts.forEach(([x, y], v) => {
      const i = ti * 3 + v;
      pos.set([x - 0.5, y - 0.5, 0], i * 3);
      uv.set([x, y], i * 2);
      ctr.set([cx, cy, 0], i * 3);
      rnd.set(r, i * 4);
    });
    ti++;
  };
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x0 = i / cols, x1 = (i + 1) / cols, y0 = j / rows, y1 = (j + 1) / rows;
      if ((i + j) % 2) {
        push([[x0, y0], [x1, y0], [x1, y1]]);
        push([[x0, y0], [x1, y1], [x0, y1]]);
      } else {
        push([[x0, y0], [x1, y0], [x0, y1]]);
        push([[x1, y0], [x1, y1], [x0, y1]]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("aCenter", new THREE.BufferAttribute(ctr, 3));
  g.setAttribute("aRand", new THREE.BufferAttribute(rnd, 4));
  return g;
}

function buildBurst(n: number, color: THREE.Color) {
  const pos = new Float32Array(n * 3);
  const dir = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const rnd = new Float32Array(n);
  const pal = PALETTE.map((c) => new THREE.Color(c));
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2;
    const r = 0.4 + Math.random() * 0.6;
    dir.set([Math.cos(th) * r, Math.sin(th) * r, (Math.random() - 0.5) * 0.6], i * 3);
    const c = i % 3 === 0 ? color : pal[Math.floor(Math.random() * pal.length)];
    col.set([c.r, c.g, c.b], i * 3);
    rnd[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
  g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aRand", new THREE.BufferAttribute(rnd, 1));
  return g;
}

// Dónde vive el tile de la foto en el grid, en unidades del mundo (z = 0).
function findTarget(id: string, size: { width: number; height: number }, vp: { width: number }, w: number) {
  const el = document.querySelector<HTMLElement>(`[data-photo-id="${CSS.escape(id)}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  if (cy < 0 || cy > size.height) return null;
  const k = vp.width / size.width;
  return { x: (cx - size.width / 2) * k, y: -(cy - size.height / 2) * k, s: (el.offsetWidth * k) / w };
}

const ASSEMBLE = 1.5;
const BURST_AT = 1.6;
const FLY_FROM = 3.4;
const FLY_TO = 4.2;

function ArrivalScene({ arrival, tex, fx, onDone }: { arrival: Arrival; tex: THREE.Texture; fx: FxRef; onDone: (id: string) => void }) {
  const viewport = useThree((s) => s.viewport);
  const color = useMemo(() => new THREE.Color(arrival.color), [arrival.color]);
  const shardGeo = useMemo(() => buildShards(18, 14), []);
  const burstGeo = useMemo(() => buildBurst(900, color), [color]);
  const shardMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: SHARD_VERT,
    fragmentShader: SHARD_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uProgress: { value: 0 },
      uSize: { value: new THREE.Vector2(1, 1) },
      uColor: { value: color },
      uGlow: { value: 0 },
      uOpacity: { value: 1 },
    },
  }), [tex, color]);
  const burstMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: BURST_VERT,
    fragmentShader: BURST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: -1 }, uScale: { value: 1 }, uPR: { value: 1 } },
  }), []);
  const frameMat = useMemo(() => new THREE.MeshBasicMaterial({
    color: color.clone().multiplyScalar(2.2), toneMapped: false, transparent: true, opacity: 0,
  }), [color]);
  useEffect(() => () => {
    shardGeo.dispose(); burstGeo.dispose(); shardMat.dispose(); burstMat.dispose(); frameMat.dispose();
  }, [shardGeo, burstGeo, shardMat, burstMat, frameMat]);

  useEffect(() => {
    const f = fx.current;
    f.tint.copy(color);
    f.pulse = 1;
    f.aberration = 1;
    f.energyTarget = 1;
    return () => { f.energyTarget = 0; };
  }, [fx, color]);

  const group = useRef<THREE.Group>(null);
  const frame = useRef<THREE.Mesh>(null);
  const st = useRef({ t0: -1, burst: false, fly: false, done: false, target: null as ReturnType<typeof findTarget> });

  const img = tex.image as { width: number; height: number };
  const aspect = img.width / img.height || 1;
  const w = Math.min(viewport.width * 0.6, viewport.height * 0.56 * aspect);
  const h = w / aspect;
  const baseY = viewport.height * 0.02;

  useFrame((state) => {
    const s = st.current;
    const now = state.clock.elapsedTime;
    if (s.t0 < 0) s.t0 = now;
    const t = now - s.t0;
    const f = fx.current;
    const u = shardMat.uniforms;

    u.uSize.value.set(w, h);
    u.uProgress.value = clamp01((t - 0.1) / ASSEMBLE);

    if (t >= BURST_AT && !s.burst) {
      s.burst = true;
      f.pulse = 1;
      f.bloom = 1;
      f.aberration = 0.6;
    }
    burstMat.uniforms.uT.value = s.burst ? t - BURST_AT : -1;
    burstMat.uniforms.uScale.value = w;
    burstMat.uniforms.uPR.value = state.gl.getPixelRatio();
    u.uGlow.value = s.burst ? Math.exp(-(t - BURST_AT) * 4) : 0;

    if (t >= FLY_FROM && !s.fly) {
      s.fly = true;
      s.target = findTarget(arrival.id, state.size, state.viewport, w);
      f.energyTarget = 0;
      f.aberration = 0.7;
    }
    const fly = easeInOut(clamp01((t - FLY_FROM) / (FLY_TO - FLY_FROM)));
    const tg = s.target ?? { x: 0, y: baseY, s: 0 };
    const g = group.current;
    if (g) {
      g.position.set(lerp(0, tg.x, fly), lerp(baseY, tg.y, fly), 0);
      g.scale.setScalar(Math.max(0.0001, lerp(1, tg.s, fly)));
      g.rotation.y = Math.sin(t * 0.9) * 0.06 * (1 - fly);
      g.rotation.x = Math.cos(t * 0.7) * 0.03 * (1 - fly);
    }
    if (frame.current) frame.current.scale.set(w + w * 0.035, h + w * 0.035, 1);
    frameMat.opacity = smooth(1.4, 1.9, t) * (1 - fly);
    u.uOpacity.value = 1 - smooth(0.7, 1, fly);

    if (t >= FLY_TO + 0.05 && !s.done) {
      s.done = true;
      onDone(arrival.id);
    }
  });

  return (
    <>
      <group ref={group}>
        <mesh ref={frame} material={frameMat} position={[0, 0, -0.02]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
        <mesh geometry={shardGeo} material={shardMat} frustumCulled={false} />
      </group>
      <points geometry={burstGeo} material={burstMat} frustumCulled={false} position={[0, baseY, 0.5]} />
    </>
  );
}

function ArrivalFX({ arrival, fx, onDone }: { arrival: Arrival; fx: FxRef; onDone: (id: string) => void }) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let alive = true;
    loadTex(arrival.url)
      .then((t) => alive && setTex(t))
      .catch(() => alive && onDone(arrival.id));
    return () => { alive = false; };
  }, [arrival.url, arrival.id, onDone]);
  if (!tex) return null;
  return <ArrivalScene arrival={arrival} tex={tex} fx={fx} onDone={onDone} />;
}

function Effects({ fx }: { fx: FxRef }) {
  const bloom = useRef<BloomEffect>(null);
  const ca = useRef<ChromaticAberrationEffect>(null);
  const offset = useMemo(() => new THREE.Vector2(0.0004, 0.0003), []);
  useFrame(() => {
    const f = fx.current;
    if (bloom.current) bloom.current.intensity = 0.55 + f.bloom * 2.2;
    if (ca.current) ca.current.offset.set(0.0004 + f.aberration * 0.009, 0.0003 + f.aberration * 0.004);
  });
  return (
    <EffectComposer multisampling={0}>
      <Bloom ref={bloom} mipmapBlur luminanceThreshold={0.75} luminanceSmoothing={0.2} intensity={0.55} />
      <ChromaticAberration ref={ca} offset={offset} radialModulation modulationOffset={0.2} />
      <Noise opacity={0.045} />
      <Vignette offset={0.25} darkness={0.75} />
    </EffectComposer>
  );
}

class GLBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) {
    console.error("[muro-gl] WebGL falló, vuelvo al muro CSS", error);
    this.props.onFail();
  }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function MuroGL({ spotUrl, arrival, onArrivalDone, onFail }: {
  spotUrl: string | null;
  arrival: Arrival | null;
  onArrivalDone: (id: string) => void;
  onFail: () => void;
}) {
  const fx = useRef<Fx>({ pulse: 0, energy: 0, energyTarget: 0, aberration: 0, bloom: 0, tint: new THREE.Color("#ffffff") });
  const [dpr, setDpr] = useState<number | [number, number]>([1, 1.5]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <GLBoundary onFail={onFail}>
        <Canvas
          flat
          dpr={dpr}
          camera={{ position: [0, 0, 10], fov: 50 }}
          gl={{ antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              console.error("[muro-gl] contexto WebGL perdido");
              onFail();
            });
          }}
        >
          <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr([1, 1.5])} flipflops={3} onFallback={() => setDpr(1)} />
          <FxDriver fx={fx} />
          <Backdrop url={spotUrl} fx={fx} />
          {arrival && <ArrivalFX key={arrival.id} arrival={arrival} fx={fx} onDone={onArrivalDone} />}
          <Effects fx={fx} />
        </Canvas>
      </GLBoundary>
    </div>
  );
}
