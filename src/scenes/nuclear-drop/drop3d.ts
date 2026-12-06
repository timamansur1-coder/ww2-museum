import { FLASH_PEAK } from './timeline';

/**
 * Состояние 3D-макета «Атомная эра» (Этап 5.6) как чистая функция прогресса сцены 0…1.
 * Без three: покрыто unit-тестом. Отрезки — те же, что у 2D-таймлайна (NUCLEAR_DROP_LABELS),
 * поэтому подписи и 3D совпадают, а прокрутка назад возвращает ровно то же состояние.
 * Шейдеры частиц (Blast.tsx) повторяют те же формулы (fireLit) — правки вносить в обоих местах.
 */

export type Vec3 = [number, number, number];
export type P2 = readonly [number, number];

/** Доля пути по отрезку [a, b] (в процентах прогресса), 0…1 */
export const phase = (p: number, a: number, b: number) =>
  Math.min(1, Math.max(0, (p * 100 - a) / (b - a)));

const ease = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

// ── Масштаб макета: 1 единица ≈ 400 м (условно) ───────────────────────────────────────────

/** Точка на земле под вспышкой (условно — юго-восточнее Т-образного моста и здания с куполом) */
export const HYPO: P2 = [0.9, -0.07];
/** Вспышка над макетом и основание облака */
export const BURST: Vec3 = [HYPO[0], 2.1, HYPO[1]];
/** Высота полёта и точка сброса */
export const FLIGHT_Y = 4.6;
export const RELEASE: Vec3 = [-0.4, FLIGHT_Y, HYPO[1]];
/** Наибольший радиус фронта ударной волны в кадре */
export const SHOCK_MAX = 7.5;
/** Радиус зоны, где после фронта появляются очаги пожаров */
export const FIRE_R = 2.4;
/** Наибольшая сила света вспышки (кандела three): пропорциональна flash, предел — при FLASH_PEAK */
export const LIGHT_MAX = 90;
/** Радиус зоны, где часть малоэтажных крыш оседает после прохода фронта */
export const SETTLE_R = 1.8;

// ── Облако (те же формулы — в CLOUD_VERT, Blast.tsx) ─────────────────────────────────────
/** Высота шапки к концу роста и наибольший размер частицы шапки */
export const CAP_TOP = 7.2;
export const CAP_PART = 1.6;
/** Высота шапки, радиус кольца тора и радиус его сечения при росте g 0…1 */
export const capHeight = (g: number) => mix(BURST[1], CAP_TOP, g);
export const capRing = (g: number) => mix(0.25, 2.1, g);
export const capTube = (g: number) => mix(0.2, 1.1, g);
/** Верх облака (тор или купол над ним — что выше) и полуширина, с половиной размера частицы */
export const cloudTop = (g: number) =>
  capHeight(g) + Math.max(capTube(g) * 0.75, (capRing(g) + capTube(g) * 0.5) * 0.5) + CAP_PART / 2;
export const cloudHalfWidth = (g: number) => capRing(g) + capTube(g) + CAP_PART / 2;

export interface DropState {
  plane: { x: number; opacity: number };
  /** Пунктир: доля нарисованной линии и прозрачность */
  trajectory: { drawn: number; opacity: number };
  /** Падающий объект: положение и прозрачность */
  object: { at: Vec3; opacity: number };
  /** Вспышка, 0…FLASH_PEAK */
  flash: number;
  /** Цвет вспышки: 0 — тёплый белый, 1 — янтарный (только в сторону остывания) */
  warmth: number;
  /** Ударная волна: радиус фронта, прозрачность приземного кольца и конденсационного купола */
  shock: { radius: number; ring: number; dome: number };
  /** Пылевая завеса за фронтом, 0…1 */
  dust: number;
  /** Рост облака 0…1, поворот вихря (по прогрессу, не по времени) и внутреннее свечение */
  cloud: number;
  swirl: number;
  glow: number;
  /** Очаги пожаров и дым, 0…1 (каждый очаг ещё ждёт прохода фронта — fireLit) */
  fire: number;
  smoke: number;
  /** Оседание крыш в зоне SETTLE_R, 0…1 (каждый дом ещё ждёт прохода фронта — settleAt) */
  settle: number;
}

export function stateAt(p: number): DropState {
  const fly = ease(phase(p, 0, 25));
  const leave = ease(phase(p, 25, 40));
  const fall = phase(p, 27, 45);
  const up = phase(p, 45, 49);
  const down = phase(p, 49, 55);
  const front = phase(p, 47, 75);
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
    warmth: ease(down),
    shock: {
      radius: SHOCK_MAX * easeOut(front),
      ring: Math.min(phase(p, 47, 49), 1 - phase(p, 62, 78)),
      dome: Math.min(phase(p, 47, 49), 1 - phase(p, 51, 64)),
    },
    dust: Math.min(phase(p, 48, 52), 1 - 0.6 * phase(p, 75, 95)),
    cloud: ease(phase(p, 52, 88)),
    swirl: phase(p, 52, 100),
    glow: Math.min(phase(p, 50, 56), 1 - 0.75 * phase(p, 60, 90)),
    fire: ease(phase(p, 58, 80)),
    smoke: ease(phase(p, 62, 92)),
    settle: ease(phase(p, 48, 58)),
  };
}

/** Яркость очага на расстоянии d от HYPO: горит, только когда фронт прошёл его (как в шейдере) */
export const fireLit = (d: number, s: DropState) =>
  s.fire * Math.min(1, Math.max(0, (s.shock.radius - d) / 0.5));

/** Доля оседания дома на расстоянии d от HYPO: только после прохода фронта */
export const settleAt = (d: number, s: DropState) =>
  s.settle * Math.min(1, Math.max(0, (s.shock.radius - d) / 0.4));

/** Цвет вспышки: тёплый белый #fff6e0 → янтарный #ff9d3b по warmth */
export function flashColor(warmth: number): Vec3 {
  return mix3([1, 246 / 255, 224 / 255], [1, 157 / 255, 59 / 255], warmth);
}

/** Опорные кадры камеры: [прогресс %, позиция, цель] */
type Shot = readonly [number, Vec3, Vec3];
const FIRST_SHOT: Shot = [0, [-1.5, 7.2, 10], [-1.5, 3.6, 0]]; // сверху: самолёт над макетом
const SHOTS: readonly Shot[] = [
  FIRST_SHOT,
  [25, [0.5, 7, 9.5], [0, 3.2, 0]], // сброс
  [45, [1.2, 4.2, 9.5], [0.8, 1.2, 0]], // падение к точке вспышки
  [56, [1.4, 5, 12], [0.8, 1.8, 0]], // вспышка и фронт ударной волны
  [88, [0.6, 6.8, 20], [0.7, 4.2, 0]], // облако целиком над дельтой, пожары
  [100, [0.4, 7.2, 22], [0.7, 4.2, 0]], // тишина, отъезд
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

/**
 * Шесть рукавов дельты (x, z) с севера (−z) к заливу на юге (+z) и русло выше развилок.
 * Условная схема по общему рисунку дельты, не план города.
 */
export const RIVERS: readonly { width: number; path: readonly P2[] }[] = [
  // Русло выше развилок
  {
    width: 0.46,
    path: [
      [-0.4, -6],
      [-0.2, -3.6],
      [0, -1],
    ],
  },
  // Западный рукав
  {
    width: 0.3,
    path: [
      [-0.28, -4.6],
      [-2.2, -3],
      [-3.8, 0],
      [-5, 4.9],
    ],
  },
  // Второй с запада
  {
    width: 0.26,
    path: [
      [-0.2, -3.6],
      [-1.4, -1.6],
      [-2.3, 1.5],
      [-2.8, 4.9],
    ],
  },
  // Два рукава от главной развилки у Т-образного моста
  {
    width: 0.32,
    path: [
      [0, -1],
      [-0.6, -0.2],
      [-1, 2],
      [-1.2, 4.9],
    ],
  },
  {
    width: 0.3,
    path: [
      [0, -1],
      [0.25, -0.2],
      [0.4, 2],
      [0.6, 4.9],
    ],
  },
  // Восточный рукав от русла
  {
    width: 0.3,
    path: [
      [-0.12, -2.6],
      [1.6, -1.8],
      [2.4, 1],
      [2.9, 4.9],
    ],
  },
  // Крайний восточный
  {
    width: 0.26,
    path: [
      [5.2, -6],
      [4.6, -2],
      [4.3, 1.5],
      [4.4, 4.9],
    ],
  },
];
/** Берег залива: южнее — вода */
export const BAY_Z = 4.6;
/** Половина размеров стола макета */
export const TABLE: P2 = [8, 6];
/** Здание с куполом на восточном берегу, у восточного конца Т-образного моста */
export const DOME: P2 = [0.7, -0.38];
/** Т-образный мост через развилку: перекладина поперёк реки, ножка — на мыс острова */
export const T_BRIDGE = { z: -0.52, west: -0.66, east: 0.42, stemX: -0.1, stemZ: -0.25 };
/** Парковые террасы на островах: центр и радиус */
export const PARKS: readonly { x: number; z: number; r: number }[] = [
  { x: -1.95, z: 3.3, r: 0.32 },
  { x: -0.35, z: 3.6, r: 0.28 },
  { x: 3.6, z: 2.8, r: 0.3 },
];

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
export function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export interface House {
  x: number;
  z: number;
  /** Пятно стен по x и z */
  w: number;
  d: number;
  /** Высота стен (1–2 этажа) и крыши */
  h: number;
  roof: number;
  /** gable — двускатная, hip — вальмовая, flat — плоская (каменные здания центра) */
  kind: 'gable' | 'hip' | 'flat';
  /** Конёк вдоль x (0) или вдоль z (π/2) */
  turn: number;
}

/** Шаг сетки кварталов: каждая четвёртая линия — узкая улица, в центре квартала — двор */
const CELL = 0.17;

/**
 * Малоэтажная застройка: кварталы 3×3 участка между узкими улицами, дворы, набережные
 * свободны от домов; у здания с куполом, мостов и в парках домов нет.
 */
export function cityHouses(): House[] {
  const rnd = seeded(1945);
  const out: House[] = [];
  const nx = Math.floor((TABLE[0] - 0.4) / CELL);
  const nz = Math.floor((TABLE[1] - 0.4) / CELL);
  for (let i = -nx; i <= nx; i++)
    for (let j = -nz; j <= nz; j++) {
      const r = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()] as const;
      const bi = ((i % 4) + 4) % 4;
      const bj = ((j % 4) + 4) % 4;
      if (bi === 0 || bj === 0) continue; // улица
      if (bi === 2 && bj === 2 && r[0] < 0.6) continue; // внутренний двор
      const x = i * CELL;
      const z = j * CELL;
      const at: P2 = [x, z];
      if (shoreDist(at) < 0.13) continue; // вода, каменная набережная и проезд вдоль неё
      if (Math.hypot(x - DOME[0], z - DOME[1]) < 0.42) continue;
      if (Math.abs(z - T_BRIDGE.z) < 0.12 && x > T_BRIDGE.west - 0.15 && x < T_BRIDGE.east + 0.15)
        continue;
      if (PARKS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r)) continue;
      if (Math.hypot(x / TABLE[0], z / TABLE[1]) > 0.94) continue; // край макета — по овалу
      const flat = Math.hypot(x - HYPO[0], z - HYPO[1]) < 2.2 && r[1] < 0.06;
      const w = 0.12 + r[2] * 0.03;
      const d = 0.12 + r[3] * 0.03;
      out.push({
        x,
        z,
        w,
        d,
        h: flat ? 0.12 + r[4] * 0.08 : r[4] < 0.3 ? 0.075 : 0.045,
        roof: flat ? 0.008 : 0.04 + r[5] * 0.015,
        kind: flat ? 'flat' : r[5] < 0.3 ? 'hip' : 'gable',
        turn: w >= d ? 0 : Math.PI / 2,
      });
    }
  return out;
}

/** Каменные набережные: по стенке вдоль каждого берега каждого отрезка рукава */
export function embankments() {
  return RIVERS.flatMap((r) =>
    pairs(r.path).flatMap(([a, b]) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / len;
      const nz = (b[0] - a[0]) / len;
      return [1, -1].map((side) => ({
        x: (a[0] + b[0]) / 2 + nx * side * (r.width / 2 + 0.015),
        z: (a[1] + b[1]) / 2 + nz * side * (r.width / 2 + 0.015),
        length: len + 0.02,
        angle: -Math.atan2(b[1] - a[1], b[0] - a[0]),
      }));
    }),
  );
}

/** Мосты: два на каждом рукаве ниже развилок (середины последних отрезков) */
export function bridges() {
  return RIVERS.slice(1).flatMap((r) =>
    pairs(r.path)
      .slice(-2)
      .map(([a, b]) => ({
        x: (a[0] + b[0]) / 2,
        z: (a[1] + b[1]) / 2,
        // Поперёк течения
        angle: -Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2,
        length: r.width + 0.16,
      })),
  );
}

/** Детерминированное «случайное» 0…1 по месту дома: не зависит от порядка обхода */
const hash = (x: number, z: number, k: number) => {
  const v = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

export interface Settle {
  /** Расстояние до HYPO */
  d: number;
  /** Доля высоты, на которую дом оседает, наклон (рад) по x и z, сдвиг с места */
  sink: number;
  tilt: P2;
  shift: P2;
}

/**
 * Оседает ли дом и как: около половины малоэтажных домов в зоне SETTLE_R. Каменные здания
 * и здание с куполом (отдельный компонент, его участок свободен от домов) стоят.
 */
export function settleOf(h: House): Settle | null {
  const d = Math.hypot(h.x - HYPO[0], h.z - HYPO[1]);
  if (h.kind === 'flat' || d > SETTLE_R || hash(h.x, h.z, 0) > 0.5) return null;
  return {
    d,
    sink: 0.4 + 0.35 * hash(h.x, h.z, 1),
    tilt: [(hash(h.x, h.z, 2) - 0.5) * 0.7, (hash(h.x, h.z, 3) - 0.5) * 0.7],
    shift: [(hash(h.x, h.z, 4) - 0.5) * 0.03, (hash(h.x, h.z, 5) - 0.5) * 0.03],
  };
}

/** Очаги пожаров: часть домов в зоне FIRE_R, с расстоянием до HYPO (для порядка возгорания) */
export function fireSpots() {
  const rnd = seeded(806);
  return cityHouses()
    .map((h) => ({
      x: h.x,
      z: h.z,
      y: h.h + h.roof * 0.6,
      d: Math.hypot(h.x - HYPO[0], h.z - HYPO[1]),
    }))
    .filter((s) => s.d < FIRE_R && s.d > 0.35 && rnd() < (s.d < SETTLE_R ? 0.5 : 0.3));
}
