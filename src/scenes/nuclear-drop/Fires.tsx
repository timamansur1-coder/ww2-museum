import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  type PerspectiveCamera,
  type Points,
  type ShaderMaterial,
} from 'three';
import { pointScale } from './Blast';
import { type DropState, fireSpots, seeded, SETTLE_R } from './drop3d';

/**
 * Очаги пожаров и дым в кварталах после прохода фронта (Этап 5.6) — сдержанно: тусклое
 * тление на крышах и тёмные струи, сносимые ветром; в зоне оседания крыш (SETTLE_R) очагов
 * больше, тление ярче, а шлейфы выше и плотнее. Людей нет.
 * Очаг виден только после фронта — та же формула, что fireLit в drop3d.ts.
 * Мерцание и подъём дыма идут по времени, но их амплитуда — от прогресса (uFire, uSmoke):
 * при прокрутке назад всё гаснет полностью.
 */

const SPOTS = fireSpots();
const EMBERS_PER_SPOT = 3;
const SMOKE_PER_SPOT = 24;
/** Кадры для мерцания и дыма — ~15 в секунду и только пока очаги видны */
const FIRE_FPS = 15;

const LIT = /* glsl */ `
  uniform float uRadius;
  float litAt(float d, float amount) { return amount * clamp((uRadius - d) / 0.5, 0.0, 1.0); }
  // 1 — зона оседания крыш, 0 — дальше (мягкая граница)
  float coreAt(float d) { return smoothstep(${(SETTLE_R + 0.2).toFixed(2)}, ${(SETTLE_R - 0.2).toFixed(2)}, d); }
`;

const EMBER_VERT = /* glsl */ `
  attribute float aDist;
  attribute float aSeed;
  uniform float uFire;
  uniform float uTime;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;
  ${LIT}
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (0.13 + 0.07 * aSeed) * uScale / -mv.z;
    float flick = 0.72 + 0.28 * sin(uTime * (5.0 + aSeed * 4.0) + aSeed * 40.0) * sin(uTime * (2.3 + aSeed) + aSeed * 13.0);
    vColor = mix(vec3(1.0, 0.6, 0.23), vec3(0.7, 0.22, 0.12), aSeed);
    vAlpha = litAt(aDist, uFire) * flick * (0.75 + 0.25 * coreAt(aDist));
  }
`;

const SMOKE_VERT = /* glsl */ `
  attribute float aDist;
  attribute vec2 aSeed;
  uniform float uSmoke;
  uniform float uTime;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;
  ${LIT}
  void main() {
    float t = fract(aSeed.x + uTime * 0.035);
    float core = coreAt(aDist);
    // Подъём со сносом ветром на восток (+x), лёгкое колебание струи; над зоной оседания — выше
    float rise = mix(1.8, 3.2, core);
    vec3 p = position + vec3(t * t * rise * 0.65, t * rise, sin(aSeed.y * 6.2832 + t * 3.0) * 0.08);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = mix(0.07, 0.42, t) * (1.0 + 0.4 * core) * uScale / -mv.z;
    // Низ струи слегка подсвечен тлением, выше — ровный тёмно-серый
    vColor = vec3(0.27, 0.26, 0.24) + vec3(0.22, 0.08, 0.03) * (1.0 - t) * (1.0 - t);
    vAlpha = litAt(aDist, uSmoke) * sin(3.14159 * t) * mix(0.4, 0.52, core);
  }
`;

const SOFT_POINT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5 || vAlpha <= 0.001) discard;
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor, a * a * vAlpha);
  }
`;

function buildGeometry(perSpot: number, seedSize: 1 | 2, jitter: number, seed: number) {
  const rnd = seeded(seed);
  const pos: number[] = [];
  const dist: number[] = [];
  const seeds: number[] = [];
  for (const s of SPOTS)
    for (let i = 0; i < perSpot; i++) {
      pos.push(s.x + (rnd() - 0.5) * jitter, s.y + 0.02, s.z + (rnd() - 0.5) * jitter);
      dist.push(s.d);
      for (let k = 0; k < seedSize; k++) seeds.push(rnd());
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aDist', new Float32BufferAttribute(dist, 1));
  g.setAttribute('aSeed', new Float32BufferAttribute(seeds, seedSize));
  return g;
}

export function Fires({
  state,
  running,
}: {
  state: React.RefObject<DropState | null>;
  running: boolean;
}) {
  const embers = useRef<Points>(null);
  const smoke = useRef<Points>(null);
  const invalidate = useThree((st) => st.invalidate);
  const geometry = useMemo(
    () => ({
      embers: buildGeometry(EMBERS_PER_SPOT, 1, 0.08, 61),
      smoke: buildGeometry(SMOKE_PER_SPOT, 2, 0.04, 62),
    }),
    [],
  );
  useEffect(
    () => () => {
      geometry.embers.dispose();
      geometry.smoke.dispose();
    },
    [geometry],
  );
  const emberU = useMemo(
    () => ({
      uRadius: { value: 0 },
      uFire: { value: 0 },
      uTime: { value: 0 },
      uScale: { value: 1 },
    }),
    [],
  );
  const smokeU = useMemo(
    () => ({
      uRadius: { value: 0 },
      uSmoke: { value: 0 },
      uTime: { value: 0 },
      uScale: { value: 1 },
    }),
    [],
  );
  // Холст рисует кадры по требованию: для мерцания — редкие кадры, пока очаги видны
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if ((state.current?.fire ?? 0) > 0) invalidate();
    }, 1000 / FIRE_FPS);
    return () => window.clearInterval(id);
  }, [running, invalidate, state]);
  useFrame((st) => {
    const s = state.current;
    if (!s) return;
    const scale = pointScale(st.camera as PerspectiveCamera, st.size.height * st.viewport.dpr);
    const time = st.clock.elapsedTime;
    const e = embers.current;
    if (e) {
      e.visible = s.fire > 0.001;
      const u = (e.material as ShaderMaterial).uniforms;
      if (u.uRadius) u.uRadius.value = s.shock.radius;
      if (u.uFire) u.uFire.value = s.fire;
      if (u.uTime) u.uTime.value = time;
      if (u.uScale) u.uScale.value = scale;
    }
    const k = smoke.current;
    if (k) {
      k.visible = s.smoke > 0.001;
      const u = (k.material as ShaderMaterial).uniforms;
      if (u.uRadius) u.uRadius.value = s.shock.radius;
      if (u.uSmoke) u.uSmoke.value = s.smoke;
      if (u.uTime) u.uTime.value = time;
      if (u.uScale) u.uScale.value = scale;
    }
  });
  return (
    <>
      <points ref={smoke} geometry={geometry.smoke} frustumCulled={false}>
        <shaderMaterial
          uniforms={smokeU}
          vertexShader={SMOKE_VERT}
          fragmentShader={SOFT_POINT}
          transparent
          depthWrite={false}
        />
      </points>
      <points ref={embers} geometry={geometry.embers} frustumCulled={false}>
        <shaderMaterial
          uniforms={emberU}
          vertexShader={EMBER_VERT}
          fragmentShader={SOFT_POINT}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
    </>
  );
}
