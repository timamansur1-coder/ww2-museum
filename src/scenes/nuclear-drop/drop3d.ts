import { FLASH_PEAK } from './timeline';

/**
 * Состояние 3D-макета «Атомная эра» (Этап 5.6) как чистая функция прогресса сцены 0…1.
 * Без three: покрыто unit-тестом. Отрезки — те же, что у 2D-таймлайна (NUCLEAR_DROP_LABELS),
 * поэтому подписи и 3D совпадают, а прокрутка назад возвращает ровно то же состояние.
 */

export type Vec3 = [number, number, number];

/** Доля пути по отрезку [a, b] (в процентах прогресса), 0…1 */
export const phase = (p: number, a: number, b: number) =>
  Math.min(1, Math.max(0, (p * 100 - a) / (b - a)));

const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

/** Точка над макетом, где вспышка и основание облака (условно, не масштаб) */
export const BURST: Vec3 = [0.6, 1.1, 0.2];
/** Высота полёта и точка сброса */
export const FLIGHT_Y = 4.6;
export const RELEASE: Vec3 = [-0.6, FLIGHT_Y, 0.2];

export interface DropState {
  plane: { x: number; opacity: number };
  /** Пунктир: доля нарисованной линии и прозрачность */
  trajectory: { drawn: number; opacity: number };
  /** Падающий объект: положение и прозрачность */
  object: { at: Vec3; opacity: number };
  /** Вспышка, 0…FLASH_PEAK */
  flash: number;
  /** Рост облака, 0…1 */
  cloud: number;
  ring: { scale: number; opacity: number };
}

export function stateAt(p: number): DropState {
  const fly = ease(phase(p, 0, 25));
  const leave = ease(phase(p, 25, 40));
  const fall = phase(p, 27, 45);
  const up = phase(p, 45, 49);
  const down = phase(p, 49, 55);
  return {
    plane: {
      x: leave > 0 ? mix(RELEASE[0], 9, leave) : mix(-9, RELEASE[0], fly),
      opacity: Math.min(phase(p, 0, 8), 1 - leave),
    },
    trajectory: { drawn: phase(p, 26, 45), opacity: 1 - phase(p, 45, 48) },
    object: {
      // Падение с ускорением (t²) по прямой к точке вспышки
      at: mix3(RELEASE, BURST, fall * fall),
      opacity: Math.min(phase(p, 25, 27), 1 - phase(p, 45, 46)),
    },
    flash: FLASH_PEAK * (p * 100 < 49 ? ease(up) : 1 - ease(down)),
    cloud: ease(phase(p, 55, 87)),
    ring: {
      scale: p * 100 < 58 ? mix(0.05, 0.2, phase(p, 55, 58)) : mix(0.2, 1, phase(p, 58, 80)),
      opacity: p * 100 < 58 ? mix(0, 0.9, phase(p, 55, 58)) : mix(0.9, 0.35, phase(p, 58, 80)),
    },
  };
}

/** Опорные кадры камеры: [прогресс %, позиция, цель] */
type Shot = readonly [number, Vec3, Vec3];
const FIRST_SHOT: Shot = [0, [-1.5, 7.2, 10], [-1.5, 3.6, 0]]; // сверху: самолёт над макетом
const SHOTS: readonly Shot[] = [
  FIRST_SHOT,
  [25, [0.5, 7, 9.5], [0, 3.2, 0]], // сброс
  [45, [0.5, 4.4, 11], [0.4, 1.6, 0]], // падение к точке вспышки
  [55, [0.5, 4.4, 11.5], [0.4, 1.8, 0]],
  [87, [0, 5.4, 15], [0.3, 3.2, 0]], // облако целиком
  [100, [0, 6, 17], [0.3, 3, 0]], // тишина, отъезд
];

/** Камера по прогрессу (узкий экран — тот же путь, шире угол обзора) */
export function cameraAt(p: number): { pos: Vec3; target: Vec3 } {
  const at = p * 100;
  let from = FIRST_SHOT;
  let to = FIRST_SHOT;
  for (const shot of SHOTS) {
    to = shot;
    if (shot[0] >= at) break;
    from = shot;
  }
  const t = to[0] === from[0] ? 0 : ease(Math.min(1, (at - from[0]) / (to[0] - from[0])));
  return { pos: mix3(from[1], to[1], t), target: mix3(from[2], to[2], t) };
}

/** Соседние пары точек ломаной: [a, b] для каждого отрезка */
export const pairs = <T>(xs: readonly T[]) =>
  xs.flatMap((b, i) => {
    const a = xs[i - 1];
    return a === undefined ? [] : [[a, b] as const];
  });

// ── Макет города ──────────────────────────────────────────────────────────────────────────

/** Рукава реки в дельте (x, z), с севера (−z) к заливу на юге (+z); условная схема, не план */
export const RIVERS: readonly { width: number; path: readonly [number, number][] }[] = [
  {
    width: 0.44,
    path: [
      [-0.8, -5.5],
      [-0.5, -3.2],
    ],
  },
  {
    width: 0.34,
    path: [
      [-0.5, -3.2],
      [-2.4, -1],
      [-3.6, 2],
      [-4.2, 5.5],
    ],
  },
  {
    width: 0.3,
    path: [
      [-0.5, -3.2],
      [-1.3, -0.5],
      [-1.8, 2.5],
      [-2, 5.5],
    ],
  },
  {
    width: 0.32,
    path: [
      [-0.5, -3.2],
      [0.1, -0.8],
      [0.2, 2.5],
      [0.4, 5.5],
    ],
  },
  {
    width: 0.32,
    path: [
      [-0.5, -3.2],
      [1.3, -1.5],
      [2.3, 1.5],
      [2.9, 5.5],
    ],
  },
  {
    width: 0.3,
    path: [
      [1.3, -1.5],
      [3.4, 0],
      [4.6, 3],
      [5.6, 5.5],
    ],
  },
];
/** Берег залива: южнее — вода */
export const BAY_Z = 4.6;
/** Условное здание с куполом у реки */
export const DOME: [number, number] = [0.52, -0.45];

type P2 = readonly [number, number];
function segDist([px, pz]: P2, [ax, az]: P2, [bx, bz]: P2) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

/** Расстояние от точки до ближайшего берега: < 0 — точка в воде */
export function shoreDist(p: P2) {
  let d = BAY_Z - p[1];
  for (const r of RIVERS)
    for (const [a, b] of pairs(r.path)) d = Math.min(d, segDist(p, a, b) - r.width / 2);
  return d;
}

/** Детерминированный псевдослучайный ряд: макет одинаков при каждой загрузке */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export interface Block {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** Низкие кварталы на суше: не в воде, не на мостах и не вплотную к зданию с куполом */
export function cityBlocks(): Block[] {
  const rnd = seeded(1945);
  const out: Block[] = [];
  for (let x = -6.8; x <= 6.8; x += 0.3)
    for (let z = -5; z <= BAY_Z; z += 0.3) {
      const w = 0.16 + rnd() * 0.08;
      const d = 0.16 + rnd() * 0.08;
      const h = 0.05 + rnd() * rnd() * 0.18;
      const at: P2 = [x + (rnd() - 0.5) * 0.06, z + (rnd() - 0.5) * 0.06];
      if (rnd() < 0.14) continue; // скверы и улицы
      if (shoreDist(at) < Math.max(w, d) / 2 + 0.1) continue;
      if (Math.hypot(at[0] - DOME[0], at[1] - DOME[1]) < 0.42) continue;
      if (Math.hypot(at[0], at[1] * 1.3) > 7.2) continue; // край макета — по овалу
      out.push({ x: at[0], z: at[1], w, d, h });
    }
  return out;
}

/** Мосты: два на каждом рукаве (на середине второго и третьего отрезка или одного отрезка) */
export function bridges() {
  return RIVERS.flatMap((r) => {
    return pairs(r.path)
      .slice(-2)
      .map(([a, b]) => ({
        x: (a[0] + b[0]) / 2,
        z: (a[1] + b[1]) / 2,
        // Поперёк течения
        angle: -Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2,
        length: r.width + 0.18,
      }));
  });
}
