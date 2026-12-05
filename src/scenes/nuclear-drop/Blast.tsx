import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  type Mesh,
  type PerspectiveCamera,
  type PointLight,
  type Points,
  type ShaderMaterial,
  type Sprite,
} from 'three';
import {
  BURST,
  CAP_PART,
  CAP_TOP,
  type DropState,
  flashColor,
  HYPO,
  LIGHT_MAX,
  seeded,
  SHOCK_MAX,
} from './drop3d';
import { FLASH_PEAK } from './timeline';

/**
 * Вспышка, ударная волна, пылевая завеса и облако (Этап 5.6). Сдержанно, по CONTENT_GUIDE 6.2:
 * одна вспышка с ограниченным пиком, приглушённые цвета, полупрозрачные слои, без «аттракциона».
 * Каждый параметр — из stateAt(прогресс): прокрутка назад возвращает то же состояние.
 * Юниформы меняются через ref на материал (не через замыкание на useMemo).
 */

type Uniforms = Record<string, { value: unknown }>;
const setU = (m: ShaderMaterial | null | undefined, values: Record<string, unknown>) => {
  if (!m) return;
  const u = m.uniforms as Uniforms;
  for (const [k, v] of Object.entries(values)) if (u[k]) u[k].value = v;
};

/** Перевод размера частицы (в единицах сцены) в пиксели при текущем угле обзора */
export const pointScale = (camera: PerspectiveCamera, heightPx: number) =>
  heightPx / (2 * Math.tan((camera.fov * Math.PI) / 360));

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

// ── Вспышка: мягкое пятно и точечный свет с тенями от крыш и мостов ──────────────────────

export function Flash({ state }: { state: React.RefObject<DropState | null> }) {
  const sprite = useRef<Sprite>(null);
  const light = useRef<PointLight>(null);
  const color = useMemo(() => new Color(), []);
  const halo = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.25, 'rgba(255,255,255,0.5)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => halo.dispose(), [halo]);
  useFrame(() => {
    const s = state.current;
    if (!s) return;
    const [r, g, b] = flashColor(s.warmth);
    const sp = sprite.current;
    if (sp) {
      sp.visible = s.flash > 0.001;
      sp.scale.setScalar(1 + (s.flash / FLASH_PEAK) * 6);
      sp.material.opacity = s.flash;
      sp.material.color.setRGB(r, g, b);
    }
    const l = light.current;
    if (l) {
      // Сила света пропорциональна flash: тот же единственный пик ≤ FLASH_PEAK (WCAG 2.3.1)
      l.intensity = (LIGHT_MAX * s.flash) / FLASH_PEAK;
      l.color.copy(color.setRGB(r, g, b));
    }
  });
  return (
    <>
      <sprite ref={sprite} position={BURST}>
        <spriteMaterial map={halo} transparent blending={AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight
        ref={light}
        position={BURST}
        intensity={0}
        distance={16}
        decay={1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.002}
        shadow-camera-near={0.05}
        shadow-camera-far={14}
      />
    </>
  );
}

// ── Ударная волна: конденсационный купол и приземное кольцо ──────────────────────────────

const DOME_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const DOME_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    // Свечение по краю оболочки (френель): в центре купол почти прозрачен
    float rim = pow(1.0 - abs(dot(vNormal, vView)), 2.0);
    // Плотная полупрозрачная оболочка конденсации: светлый край и молочная середина
    gl_FragColor = vec4(vec3(0.93, 0.91, 0.86), (0.12 + rim * 0.55) * uOpacity);
  }
`;
const RING_VERT = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vXZ = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const RING_FRAG = /* glsl */ `
  uniform vec2 uCenter;
  uniform float uRadius;
  uniform float uOpacity;
  varying vec2 vXZ;
  void main() {
    float d = distance(vXZ, uCenter);
    // Светлый фронт и слабая дымка за ним; впереди фронта — ничего
    float front = exp(-pow((d - uRadius) / 0.18, 2.0));
    float haze = smoothstep(uRadius, 0.0, d) * 0.14;
    float a = (front * 0.75 + haze) * uOpacity;
    if (a < 0.003) discard;
    // Кольцо давления: светлый фронт с тёплой кромкой
    gl_FragColor = vec4(mix(vec3(0.96, 0.92, 0.84), vec3(1.0, 0.78, 0.5), front * 0.4), a);
  }
`;

// Рябь у самой земли: тест глубины прячет её под домами — видна на воде, улицах, набережных
const RIPPLE_FRAG = /* glsl */ `
  uniform vec2 uCenter;
  uniform float uRadius;
  uniform float uOpacity;
  varying vec2 vXZ;
  void main() {
    float x = distance(vXZ, uCenter) - uRadius;
    float behind = x < 0.0 ? exp(x / 0.35) : exp(-pow(x / 0.06, 2.0));
    float bands = 0.55 + 0.45 * cos(x * 55.0);
    float a = behind * bands * uOpacity * 0.5;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vec3(1.0, 0.86, 0.62), a);
  }
`;

export function Shock({ state }: { state: React.RefObject<DropState | null> }) {
  const dome = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  const domeU = useMemo(() => ({ uOpacity: { value: 0 } }), []);
  const ripple = useRef<Mesh>(null);
  const ringU = useMemo(
    () => ({ uCenter: { value: [...HYPO] }, uRadius: { value: 0 }, uOpacity: { value: 0 } }),
    [],
  );
  const rippleU = useMemo(
    () => ({ uCenter: { value: [...HYPO] }, uRadius: { value: 0 }, uOpacity: { value: 0 } }),
    [],
  );
  useFrame(() => {
    const s = state.current;
    if (!s) return;
    const d = dome.current;
    if (d) {
      d.visible = s.shock.dome > 0.001;
      d.scale.set(
        s.shock.radius * 0.6 + 0.01,
        s.shock.radius * 0.45 + 0.01,
        s.shock.radius * 0.6 + 0.01,
      );
      setU(d.material as ShaderMaterial, { uOpacity: s.shock.dome });
    }
    const r = ring.current;
    if (r) {
      r.visible = s.shock.ring > 0.001;
      setU(r.material as ShaderMaterial, { uRadius: s.shock.radius, uOpacity: s.shock.ring });
    }
    const w = ripple.current;
    if (w) {
      w.visible = s.shock.ring > 0.001;
      setU(w.material as ShaderMaterial, { uRadius: s.shock.radius, uOpacity: s.shock.ring });
    }
  });
  return (
    <>
      <mesh ref={dome} position={[HYPO[0], 0, HYPO[1]]}>
        <sphereGeometry args={[1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <shaderMaterial
          uniforms={domeU}
          vertexShader={DOME_VERT}
          fragmentShader={DOME_FRAG}
          transparent
          depthWrite={false}
          side={2}
        />
      </mesh>
      {/* Плоскость чуть выше крыш: фронт идёт по воде и кварталам */}
      <mesh ref={ring} position-y={0.14} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[SHOCK_MAX * 2 + 2, SHOCK_MAX * 2 + 2]} />
        <shaderMaterial
          uniforms={ringU}
          vertexShader={RING_VERT}
          fragmentShader={RING_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ripple} position-y={0.02} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[SHOCK_MAX * 2 + 2, SHOCK_MAX * 2 + 2]} />
        <shaderMaterial
          uniforms={rippleU}
          vertexShader={RING_VERT}
          fragmentShader={RIPPLE_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

// ── Пылевая завеса: поднимается там, где прошёл фронт ────────────────────────────────────

const DUST_VERT = /* glsl */ `
  attribute vec2 aSeed;
  uniform vec2 uCenter;
  uniform float uRadius;
  uniform float uDust;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = distance(position.xz, uCenter);
    float t = clamp((uRadius - d) / 0.9, 0.0, 1.0);
    // Вал пыли за фронтом: выше и плотнее у самого фронта, ближе к центру — оседает
    float wall = exp(-pow((uRadius - d - 0.45) / 0.6, 2.0));
    vec3 p = position;
    p.y += t * (0.1 + 0.35 * aSeed.x) + wall * 0.5 * aSeed.x;
    p.xz += normalize(position.xz - uCenter + 1e-4) * t * 0.15;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (0.26 + 0.34 * aSeed.y) * (1.0 + wall * 0.8) * uScale / -mv.z;
    // Серо-янтарная пыль: у фронта теплее
    vColor = mix(vec3(0.42, 0.38, 0.33), vec3(0.66, 0.56, 0.42), aSeed.y * 0.6 + wall * 0.4);
    // Пыль гуще в валу у фронта, в центре реже: осевшие кварталы видны сквозь неё
    vAlpha = t * uDust * (0.12 + 0.5 * wall);
  }
`;

export function Dust({
  state,
  count,
}: {
  state: React.RefObject<DropState | null>;
  count: number;
}) {
  const ref = useRef<Points>(null);
  const geometry = useMemo(() => {
    const rnd = seeded(1208);
    const pos: number[] = [];
    const seed: number[] = [];
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 0.3 + Math.sqrt(rnd()) * (SHOCK_MAX - 0.5);
      pos.push(HYPO[0] + Math.cos(a) * r, 0.04, HYPO[1] + Math.sin(a) * r * 0.8);
      seed.push(rnd(), rnd());
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new Float32BufferAttribute(seed, 2));
    return g;
  }, [count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const uniforms = useMemo(
    () => ({
      uCenter: { value: [...HYPO] },
      uRadius: { value: 0 },
      uDust: { value: 0 },
      uScale: { value: 1 },
    }),
    [],
  );
  useFrame((st) => {
    const s = state.current;
    const p = ref.current;
    if (!s || !p) return;
    p.visible = s.dust > 0.001;
    setU(p.material as ShaderMaterial, {
      uRadius: s.shock.radius,
      uDust: s.dust,
      uScale: pointScale(st.camera as PerspectiveCamera, st.size.height * st.viewport.dpr),
    });
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={DUST_VERT}
        fragmentShader={SOFT_POINT}
        transparent
        depthWrite={false}
      />
    </points>
  );
}

// ── Облако: столб, вихрь-тор в шапке, воротник, юбка, тлеющее ядро, пыль у основания ─────

const CLOUD_VERT = /* glsl */ `
  attribute vec4 aSeed;
  attribute float aRole;
  uniform float uCloud;
  uniform float uSwirl;
  uniform float uGlow;
  uniform float uOpacity;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;
  const float TAU = 6.2831853;
  void main() {
    float g = uCloud;
    // Шапка поднимается от точки вспышки, столб дорастает до неё снизу (как capHeight в drop3d.ts)
    float capH = mix(${BURST[1].toFixed(2)}, ${CAP_TOP.toFixed(2)}, g);
    float R = mix(0.25, 2.1, g);
    float rr = mix(0.2, 1.1, g);
    float stemTop = capH * smoothstep(0.0, 0.45, g);
    vec3 p;
    float size;
    if (aRole < 0.5) {
      // Столб: плотный, расширяется к земле и к шапке
      float t = fract(aSeed.x + uSwirl * 0.8);
      float h = t * stemTop;
      float r = mix(0.18, 0.5, aSeed.z) * (0.55 + 0.45 * g) * (1.0 + 0.6 * (1.0 - t) + 0.5 * t * t);
      float a = aSeed.y * TAU + uSwirl * 2.0 + h * 0.5;
      p = vec3(cos(a) * r, h, sin(a) * r);
      size = mix(0.4, 0.8, aSeed.w);
    } else if (aRole < 1.5) {
      float th = aSeed.x * TAU + uSwirl * 0.5;
      if (aSeed.z < 0.3) {
        // Купол шапки: клубы по верхней полусфере над вихрем
        float Rd = R + rr * 0.5;
        float ph = acos(aSeed.y);
        p = vec3(sin(ph) * cos(th) * Rd, capH + cos(ph) * Rd * 0.5, sin(ph) * sin(th) * Rd);
      } else {
        // Шапка-тор: вихрь по внутренней стороне вверх, через верх — наружу и вниз
        float k = 0.55 + 0.45 * aSeed.z;
        float ph = aSeed.y * TAU - uSwirl * 6.0;
        p = vec3((R + rr * k * cos(ph)) * cos(th), capH + rr * k * sin(ph) * 0.75, (R + rr * k * cos(ph)) * sin(th));
      }
      size = mix(0.8, ${CAP_PART.toFixed(2)}, aSeed.w);
    } else if (aRole < 2.5) {
      // Воротник конденсации под шапкой и юбка у земли
      bool collar = aSeed.w < 0.45;
      float th = aSeed.x * TAU + uSwirl * 0.3;
      float rad = collar ? R * mix(0.6, 1.25, aSeed.z) : mix(0.2, 3.4, g) * (0.5 + 0.5 * aSeed.z);
      float y = collar ? capH - rr * (0.7 + 0.3 * aSeed.y) : 0.06 + aSeed.y * 0.35 * g;
      p = vec3(cos(th) * rad, y, sin(th) * rad * (collar ? 1.0 : 0.85));
      size = collar ? 0.55 : mix(0.4, 0.8, aSeed.w);
    } else if (aRole < 3.5) {
      // Тлеющее ядро внутри купола шапки
      float th = aSeed.x * TAU + uSwirl * 0.8;
      float rad = (R + rr * 0.3) * sqrt(aSeed.z);
      p = vec3(cos(th) * rad, capH + (aSeed.y - 0.3) * rr * 0.8, sin(th) * rad);
      size = mix(0.5, 1.0, aSeed.w);
    } else {
      // Густой пылевой столб у основания
      float t = fract(aSeed.x + uSwirl * 0.4);
      float h = t * mix(0.3, 1.6, g);
      float r = mix(0.3, 1.2, aSeed.z) * (0.4 + 0.6 * g) * (1.0 - 0.4 * t);
      float a = aSeed.y * TAU + uSwirl * 1.2;
      p = vec3(cos(a) * r, h, sin(a) * r);
      size = mix(0.45, 0.9, aSeed.w);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = size * (0.55 + 0.45 * g) * uScale / -mv.z;
    // Свет сверху: верх клубов светлее, низ темнее; приглушённая серо-бежевая гамма
    float shade = clamp(0.3 + 0.7 * p.y / (capH + rr), 0.0, 1.0);
    vec3 smoke = mix(vec3(0.25, 0.23, 0.21), vec3(0.68, 0.64, 0.58), shade) * mix(0.85, 1.05, aSeed.w);
    if (aRole > 3.5) smoke = mix(vec3(0.3, 0.26, 0.21), vec3(0.5, 0.42, 0.32), aSeed.w);
    // Тёплое янтарно-багровое свечение изнутри шапки и у основания столба — гаснет по мере остывания
    vec3 core = vec3(0.0, capH, 0.0);
    float inner = exp(-dot(p - core, p - core) / (R * R + 0.2) * 2.0) + (aRole < 0.5 ? 0.35 * exp(-p.y) : 0.0);
    vec3 ember = mix(vec3(1.0, 0.6, 0.22), vec3(0.6, 0.15, 0.08), aSeed.z);
    if (aRole > 2.5 && aRole < 3.5) {
      vColor = mix(smoke * 0.6, ember, 0.25 + 0.65 * uGlow);
      vAlpha = uOpacity * 0.45 * (0.4 + 0.6 * uGlow);
    } else {
      vColor = smoke + ember * inner * uGlow * 0.6;
      // Молодое облако — разреженное: плотность растёт вместе с ним
      vAlpha = uOpacity * mix(0.24, 0.5, aSeed.z) * (0.3 + 0.7 * g);
    }
  }
`;

const DRAW_ORDER = [3, 4, 0, 2, 1] as const;

export function Cloud({
  state,
  counts,
}: {
  state: React.RefObject<DropState | null>;
  /** Частиц в столбе, шапке, воротнике с юбкой, тлеющем ядре и пылевом столбе */
  counts: readonly [number, number, number, number, number];
}) {
  const ref = useRef<Points>(null);
  const geometry = useMemo(() => {
    const rnd = seeded(645);
    const pos: number[] = [];
    const seed: number[] = [];
    const role: number[] = [];
    // Порядок отрисовки: ядро и пыль первыми — шапка и столб ложатся поверх, свечение видно сквозь них
    DRAW_ORDER.forEach((r) => {
      const n = counts[r];
      for (let i = 0; i < n; i++) {
        pos.push(0, 0, 0); // положение считает шейдер
        seed.push(rnd(), rnd(), rnd(), rnd());
        role.push(r);
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new Float32BufferAttribute(seed, 4));
    g.setAttribute('aRole', new Float32BufferAttribute(role, 1));
    return g;
  }, [counts]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const uniforms = useMemo(
    () => ({
      uCloud: { value: 0 },
      uSwirl: { value: 0 },
      uGlow: { value: 0 },
      uOpacity: { value: 0 },
      uScale: { value: 1 },
    }),
    [],
  );
  useFrame((st) => {
    const s = state.current;
    const p = ref.current;
    if (!s || !p) return;
    p.visible = s.cloud > 0.001;
    setU(p.material as ShaderMaterial, {
      uCloud: s.cloud,
      uSwirl: s.swirl,
      uGlow: s.glow,
      uOpacity: Math.min(1, s.cloud * 6),
      uScale: pointScale(st.camera as PerspectiveCamera, st.size.height * st.viewport.dpr),
    });
  });
  return (
    <points ref={ref} geometry={geometry} position={[HYPO[0], 0, HYPO[1]]} frustumCulled={false}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={CLOUD_VERT}
        fragmentShader={SOFT_POINT}
        transparent
        depthWrite={false}
      />
    </points>
  );
}
