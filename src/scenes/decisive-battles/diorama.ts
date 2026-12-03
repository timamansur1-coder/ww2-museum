import { CAMPAIGNS, SLIDE_LENGTH, SLIDE_START } from './timeline';

/**
 * 3D-экспозиция «Пять решающих кампаний» (Этап 5.5): чистая модель без импорта three —
 * она попадает и в тесты, и в ленивый чанк.
 *
 * Сцена — шесть «сцен на подиуме» в одной точке: общий план (рельефная карта с маяками)
 * и пять отдельных диорам, каждая в своём масштабе. Сцены сменяются по очереди:
 * текущая опускается под плоскость стола, следующая поднимается — в кадре всегда одна.
 */
export type Vec3 = [x: number, y: number, z: number];

/** 0 — общий план, 1…5 — диорамы кампаний в порядке CAMPAIGNS. */
export const STAGES = CAMPAIGNS.length + 1;
/** Глубина опускания сцены под стол: выше самой высокой модели (Спасская башня — 3,2). */
export const SINK = 4;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);
const smoothstep = (a: number, b: number, x: number) => smooth(clamp01((x - a) / (b - a)));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Середина окна кампании i на шкале 0…1 — туда прокручивает переключатель (start + 8). */
export const nodeCenter = (i: number) => (SLIDE_START + i * SLIDE_LENGTH + 8) / 100;

// Порядок сцен по прокрутке: общий план → 5 кампаний → снова общий план (выход сцены)
const SEQUENCE = [0, 1, 2, 3, 4, 5, 0];
const BOUNDARIES = [
  ...CAMPAIGNS.map((_, i) => (SLIDE_START + i * SLIDE_LENGTH) / 100),
  0.92, // метка exit таймлайна
];
const HALF = 0.03; // половина смены: столько уходит старая сцена и столько поднимается новая

/** Текущий отрезок прокрутки: какая сцена на подиуме и где мы внутри отрезка (0…1). */
function segmentAt(p: number) {
  let k = 0;
  while (k < BOUNDARIES.length && p >= (BOUNDARIES[k] as number)) k++;
  const from = k === 0 ? 0 : (BOUNDARIES[k - 1] as number);
  const to = k < BOUNDARIES.length ? (BOUNDARIES[k] as number) : 1;
  return { k, stage: SEQUENCE[k] as number, from, to, t: clamp01((p - from) / (to - from)) };
}

/**
 * Подъём сцен (0 — под столом, 1 — на месте) при прогрессе p. Ненулевой — не больше одной:
 * уходящая сцена опускается до границы окна, новая поднимается после неё.
 */
export function stageRise(p: number): number[] {
  const rise = Array.from({ length: STAGES }, () => 0);
  const { k, stage, from, to } = segmentAt(p);
  let r = 1;
  if (k > 0) r = Math.min(r, smoothstep(from, from + HALF, p));
  if (k < BOUNDARIES.length) r = Math.min(r, 1 - smoothstep(to - HALF, to, p));
  rise[stage] = r;
  return rise;
}

/** Ракурс сцены: точка взгляда, радиус/высота/азимут облёта — в начале и в конце отрезка. */
interface Pose {
  target: Vec3;
  radius: [number, number];
  height: [number, number];
  azimuth: [number, number];
}

// Внутри окна камера медленно наезжает (radius уменьшается) и чуть обходит макет
const POSES: Pose[] = [
  { target: [0, 0.3, 0.1], radius: [8.9, 8.6], height: [9.8, 9.4], azimuth: [0, 0.04] }, // общий план
  { target: [0.4, 1.5, -0.8], radius: [12.5, 10.5], height: [3.4, 2.9], azimuth: [-0.55, -0.32] }, // Москва
  { target: [0, 0.35, -0.6], radius: [11.5, 9.5], height: [4.2, 3.4], azimuth: [0.45, 0.7] }, // Мидуэй
  { target: [0, 1, -0.3], radius: [10.5, 8.8], height: [3.8, 3.1], azimuth: [-0.35, -0.12] }, // Сталинград
  { target: [0, 0.2, 0], radius: [8.5, 6.4], height: [4.6, 3.5], azimuth: [0.45, 0.22] }, // Курск
  { target: [0, 0.6, 0], radius: [11.5, 9.5], height: [3.6, 3], azimuth: [0.55, 0.3] }, // Нормандия
];

/** Положение камеры и точка взгляда при прогрессе p. На границе окон сцена под столом — там камера переставляется. */
export function cameraAt(p: number): { pos: Vec3; target: Vec3; stage: number } {
  const { stage, t } = segmentAt(p);
  const pose = POSES[stage] as Pose;
  const s = smooth(t);
  const r = lerp(pose.radius[0], pose.radius[1], s);
  const a = lerp(pose.azimuth[0], pose.azimuth[1], s);
  const [tx, ty, tz] = pose.target;
  return {
    pos: [tx + Math.sin(a) * r, lerp(pose.height[0], pose.height[1], s), tz + Math.cos(a) * r],
    target: [tx, ty, tz],
    stage,
  };
}

// ── Общий план: рельефная карта ──────────────────────────────────────────────────────────

/** Окно карты: весь мир без Антарктиды; центральный меридиан 10° в.д., за 180° — продолжение к востоку. */
export const MAP_WINDOW = { west: -170, east: 190, south: -57, north: 80 };
const MAP_K = 0.03;
const MAP_LAT_STRETCH = 1.15; // равнопромежуточная проекция сплющивает высокие широты

/** Долгота в окне карты: западное полушарие за 180° — продолжение к востоку. */
export const unwrapLon = (lon: number) => (lon < MAP_WINDOW.west ? lon + 360 : lon);

/** Проекция (долгота, широта) → (x, z) стола общего плана. */
export function project(lon: number, lat: number): [x: number, z: number] {
  const midLon = (MAP_WINDOW.west + MAP_WINDOW.east) / 2;
  const midLat = (MAP_WINDOW.south + MAP_WINDOW.north) / 2;
  return [(unwrapLon(lon) - midLon) * MAP_K, -(lat - midLat) * MAP_K * MAP_LAT_STRETCH];
}

type Pt = [number, number];

/** Отсечение кольца прямоугольником (Сазерленд — Ходжман); пустой результат — кольцо вне окна. */
export function clipRing(ring: Pt[], w: number, e: number, s: number, n: number): Pt[] {
  const edges: [(p: Pt) => boolean, (a: Pt, b: Pt) => Pt][] = [
    [(p) => p[0] >= w, (a, b) => [w, a[1] + ((b[1] - a[1]) * (w - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= e, (a, b) => [e, a[1] + ((b[1] - a[1]) * (e - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= s, (a, b) => [a[0] + ((b[0] - a[0]) * (s - a[1])) / (b[1] - a[1]), s]],
    [(p) => p[1] <= n, (a, b) => [a[0] + ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]), n]],
  ];
  let out = ring;
  for (const [inside, cut] of edges) {
    const input = out;
    out = [];
    input.forEach((cur, i) => {
      const prev = input[(i + input.length - 1) % input.length] as Pt;
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) out.push(cut(prev, cur));
    });
    if (out.length === 0) return [];
  }
  return out;
}

// ── Рельефы диорам (локальные координаты сцены, y — вверх) ───────────────────────────────

/** Края подиума уходят под стол: рельеф сцены растворяется в плоскости и тумане. */
const rim = (x: number, z: number, rx: number, rz: number) =>
  1 - smoothstep(0.75, 1, Math.hypot(x / rx, z / rz));

const gauss = (d: number, w: number) => Math.exp(-((d / w) ** 2));

/** Москва: неровная заснеженная равнина, овраг слева, вал с ежами на переднем плане. */
export function moscowGround(x: number, z: number) {
  const berm = 0.16 * gauss(z - 2.6, 0.22) * (1 - smoothstep(4, 5.5, Math.abs(x)));
  const drift =
    0.06 * Math.sin(x * 0.9 + z * 0.6) +
    0.04 * Math.sin(x * 1.7 + z * 0.9) +
    0.02 * Math.sin(x * 4.1 - z * 2.3);
  // Овраг: извилистое русло слева, мельче к стене
  const ravineZ = 1.4 + 0.45 * Math.sin(x * 0.7);
  const ravine = -0.3 * gauss(z - ravineZ, 0.32) * smoothstep(-1.2, -2.6, x);
  return (0.14 + berm + drift + ravine) * rim(x, z, 7.5, 6) - 0.05;
}

/** Лесополосы под Москвой: справа и слева за угловыми башнями (x, z). */
export const MOSCOW_TREES: Pt[] = Array.from({ length: 46 }, (_, k): Pt => {
  const side = k % 2 ? 1 : -1;
  const n = Math.floor(k / 2);
  return [
    side * (5.6 + (n % 4) * 0.42 + Math.sin(k * 1.7) * 0.12),
    -2.6 + n * 0.22 + Math.cos(k) * 0.08,
  ];
});

/** Ось Волги у Сталинграда (z как функция x): река перед высоким правым берегом. */
export const volgaZ = (x: number) => 2.4 + 0.25 * Math.sin(x * 0.45);

/** Сталинград: высокий террасированный правый берег с балками, спуск к Волге. */
export function stalingradGround(x: number, z: number) {
  const v = volgaZ(x);
  const terrace = 0.45 * (1 - smoothstep(v - 0.75, v - 0.25, z));
  const upper = 0.3 * (1 - smoothstep(v - 2.2, v - 1.7, z));
  const river = -0.4 * smoothstep(v - 0.45, v + 0.45, z);
  // Балки: овраги поперёк берега, глубже к реке
  const ravines =
    (-0.32 * gauss(x + 3.8, 0.38) - 0.26 * gauss(x - 4.4, 0.34)) * smoothstep(v - 3.6, v - 0.6, z);
  const uneven = 0.03 * Math.sin(x * 2.3) * Math.cos(z * 1.9);
  return (0.05 + terrace + upper + river + ravines + uneven) * rim(x, z, 8, 6.5) - 0.05;
}

type Seg = [Pt, Pt];

/** Курск: три эшелонированные линии траншей зигзагом (локальные x, z). */
export const KURSK_TRENCHES: Pt[][] = [0.6, 1.6, 2.6].map((z0, line) =>
  Array.from({ length: 13 }, (_, k): Pt => [
    -4.2 + k * 0.7,
    z0 + (k % 2 ? 0.22 : -0.1) + line * 0.05,
  ]),
);

const segments = (line: Pt[]): Seg[] => line.slice(1).map((b, k) => [line[k] as Pt, b]);
const KURSK_SEGMENTS = KURSK_TRENCHES.flatMap(segments);

function distToSeg(x: number, z: number, [a, b]: Seg) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}

/** Противотанковый ров перед рубежом обороны: линия z = DITCH_Z. */
export const DITCH_Z = -1.7;

/** Курск: мягко всхолмлённая лесостепь с ложбинами, траншеи и ров врезаны в рельеф. */
export function kurskGround(x: number, z: number) {
  const hills =
    0.16 * Math.sin(x * 0.45 + 0.4) * Math.cos(z * 0.4) + 0.06 * Math.sin(x * 1.3 - z * 0.9);
  const hollows = -0.14 * gauss(x - 2.4 * Math.sin(z * 0.5) - 1.5, 0.7) - 0.1 * gauss(z + 4.2, 0.6);
  let d = Infinity;
  for (const s of KURSK_SEGMENTS) d = Math.min(d, distToSeg(x, z, s));
  const trench = -0.16 * (1 - smoothstep(0.03, 0.07, d)) + 0.05 * gauss(d - 0.11, 0.04);
  // Ров: трапеция с отвалом грунта на стороне обороны
  const dz = z - DITCH_Z;
  const ditch =
    (-0.2 * (1 - smoothstep(0.06, 0.16, Math.abs(dz))) + 0.06 * gauss(dz - 0.28, 0.08)) *
    (1 - smoothstep(5.5, 6.5, Math.abs(x)));
  return (0.3 + hills + hollows + trench + ditch) * rim(x, z, 8, 6.5) - 0.05;
}

/** Нормандия: линия уреза воды (z как функция x). */
export const shoreZ = (x: number) => 2.3 + 0.15 * Math.sin(x * 0.7);
/** Пологий береговой склон: подъём от BLUFF.foot к BLUFF.top (по z, к плато — в −z). */
export const BLUFF = { top: -1.9, foot: 0.5, height: 1.15 };

/**
 * Нормандия (по образу Омаха-Бич): море → широкий песчано-галечный пляж → пологий склон
 * (≈ 30°) с неровностями и лощинами-выходами → плато.
 */
export function normandyGround(x: number, z: number) {
  const s = shoreZ(x);
  const beach =
    0.18 * (1 - smoothstep(BLUFF.foot - 0.1, s + 0.3, z)) - 0.32 * smoothstep(s, s + 1.2, z);
  const rise = BLUFF.height * (1 - smoothstep(BLUFF.top, BLUFF.foot, z));
  const slope = rise * (1 - rise / BLUFF.height) * 4; // 1 на середине склона, 0 у подножия и на плато
  const uneven = (0.1 * Math.sin(x * 1.3 + z * 0.8) + 0.05 * Math.sin(x * 3.1 - z * 1.7)) * slope;
  // Лощины-выходы с пляжа (draws)
  const draws = (-0.35 * gauss(x + 3.2, 0.55) - 0.3 * gauss(x - 3, 0.5)) * (rise / BLUFF.height);
  return (beach + rise + uneven + draws) * rim(x, z, 8, 7) - 0.05;
}

/** Мидуэй: центр атолла (на дальнем плане) и радиус рифа. */
export const ATOLL = { x: 0.6, z: -4.4, reef: 1.6 };

/** Мидуэй: океанское дно, кольцо рифа, мелкая лагуна и два низких острова. */
export function midwayGround(x: number, z: number) {
  const r = Math.hypot((x - ATOLL.x) / 1.15, (z - ATOLL.z) / 0.85);
  const lagoon = 0.33 * (1 - smoothstep(ATOLL.reef - 0.2, ATOLL.reef, r));
  const reef = 0.6 * gauss(r - ATOLL.reef, 0.16);
  const sand = 0.55 * gauss(Math.hypot(x - ATOLL.x + 0.7, (z - ATOLL.z - 0.75) * 1.4), 0.5);
  const eastern = 0.55 * gauss(Math.hypot(x - ATOLL.x - 0.75, (z - ATOLL.z - 0.7) * 1.6), 0.45);
  return Math.min(0.12, -0.45 + lagoon + reef + sand + eastern) * rim(x, z, 9, 7.5) - 0.05;
}

/** Уровень воды диорам — чуть выше стола. */
export const WATER_Y = 0.02;
