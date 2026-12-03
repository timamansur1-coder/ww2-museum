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
  { target: [0.7, 0, 0.2], radius: [7.4, 7], height: [6.8, 6.3], azimuth: [0, 0.06] }, // общий план
  { target: [0.4, 1.5, -0.8], radius: [12.5, 10.5], height: [3.4, 2.9], azimuth: [-0.55, -0.32] }, // Москва
  { target: [0, 0.35, 0], radius: [11.5, 9.5], height: [4, 3.2], azimuth: [0.55, 0.8] }, // Мидуэй
  { target: [0, 1, -0.3], radius: [10.5, 8.8], height: [3.8, 3.1], azimuth: [-0.35, -0.12] }, // Сталинград
  { target: [0, 0.2, 0], radius: [8.5, 6.4], height: [4.6, 3.5], azimuth: [0.45, 0.22] }, // Курск
  { target: [0, 1.3, -0.4], radius: [12, 10.2], height: [3.9, 3.3], azimuth: [0.5, 0.28] }, // Нормандия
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

/** Окно карты: от Ла-Манша до Мидуэя (долготы к востоку от 180° — со сдвигом +360°). */
export const MAP_WINDOW = { west: -20, east: 200, south: 5, north: 72 };
const MAP_K = 0.04;
const MAP_LAT_STRETCH = 1.3; // равнопромежуточная проекция сплющивает высокие широты

/** Долгота в окне карты: западное полушарие за 180° — продолжение к востоку. */
export const unwrapLon = (lon: number) => (lon < -30 ? lon + 360 : lon);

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

/** Москва: заснеженная площадь перед стеной, бруствер на переднем плане. */
export function moscowGround(x: number, z: number) {
  const berm = 0.16 * Math.exp(-(((z - 2.6) / 0.22) ** 2)) * (1 - smoothstep(4, 5.5, Math.abs(x)));
  const drift = 0.04 * Math.sin(x * 1.7 + z * 0.9) + 0.03 * Math.sin(x * 4.1 - z * 2.3);
  return (0.12 + berm + drift) * rim(x, z, 7.5, 6) - 0.05;
}

/** Ось Волги у Сталинграда (z как функция x): река перед высоким правым берегом. */
export const volgaZ = (x: number) => 2.4 + 0.25 * Math.sin(x * 0.45);

/** Сталинград: высокий берег, обрыв к Волге. */
export function stalingradGround(x: number, z: number) {
  const bank = 0.55 * (1 - smoothstep(volgaZ(x) - 1.1, volgaZ(x) - 0.3, z));
  const river = -0.35 * smoothstep(volgaZ(x) - 0.3, volgaZ(x) + 0.1, z);
  const uneven = 0.03 * Math.sin(x * 2.3) * Math.cos(z * 1.9);
  return (0.08 + bank + river + uneven) * rim(x, z, 8, 6.5) - 0.05;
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

/** Курск: пересечённая степь, траншеи врезаны в рельеф (ров и бруствер). */
export function kurskGround(x: number, z: number) {
  const hills =
    0.22 * Math.sin(x * 0.55 + 0.4) * Math.cos(z * 0.5) + 0.08 * Math.sin(x * 1.6 - z * 1.1);
  let d = Infinity;
  for (const s of KURSK_SEGMENTS) d = Math.min(d, distToSeg(x, z, s));
  const trench =
    -0.16 * (1 - smoothstep(0.03, 0.07, d)) + 0.05 * Math.exp(-(((d - 0.11) / 0.04) ** 2));
  return (0.3 + hills + trench) * rim(x, z, 8, 6.5) - 0.05;
}

/** Нормандия: море → пляж → отвесный уступ (≈ 30 м) → плато. Уступ — по линии z = CLIFF_Z. */
export const CLIFF_Z = -0.6;
export function normandyGround(x: number, z: number) {
  const edge = CLIFF_Z + 0.18 * Math.sin(x * 1.3) + 0.08 * Math.sin(x * 3.7);
  const cliff = 1 - smoothstep(edge - 0.08, edge + 0.22, z);
  // Скальная фактура уступа: несколько частот, сильнее всего на самом склоне
  const rock =
    (0.12 * Math.sin(x * 9 + z * 5) +
      0.07 * Math.sin(x * 23 - z * 7) +
      0.04 * Math.sin(x * 47 + 1)) *
    cliff *
    (1 - cliff) *
    4;
  const beach = 0.08 * (1 - smoothstep(0.8, 2.2, z)) - 0.25 * smoothstep(1.4, 2.6, z);
  // Горизонтальные пласты: уступ читается как скала, а не как складки ткани
  const strata = 0.03 * Math.sin(cliff * Math.PI * 10);
  return (lerp(beach, 2.0, cliff) + strata + rock) * rim(x, z, 8, 7) - 0.05;
}

/** Уровень воды диорам — чуть выше стола. */
export const WATER_Y = 0.02;
