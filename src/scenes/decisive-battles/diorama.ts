import { CAMPAIGNS, SLIDE_LENGTH, SLIDE_START } from './timeline';

/**
 * Условный 3D-макет «Пять решающих кампаний» (Этап 5.5): раскладка узлов, рельеф стола
 * и путь камеры. Без импорта three — модуль попадает и в тесты, и в ленивый чанк диорамы.
 * Узлы стоят по дуге в хронологическом порядке: это макет-экспозиция, а не карта.
 */
export type Vec3 = [x: number, y: number, z: number];
type Rgb = [r: number, g: number, b: number];

export interface DioramaNode {
  id: (typeof CAMPAIGNS)[number]['id'];
  at: Vec3;
}

export const NODES: readonly DioramaNode[] = [
  { id: 'moscow', at: [-9, 0, 2] },
  { id: 'midway', at: [-4.5, 0, -2.5] },
  { id: 'stalingrad', at: [0, 0, 1.5] },
  { id: 'kursk', at: [4.5, 0, -2] },
  { id: 'normandy', at: [9, 0, 1.5] },
];

/** Размер стола диорамы и уровень воды: вода — одна плоскость, она заполняет все низины. */
export const TABLE = { width: 44, depth: 26 };
export const SEA = 0;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const gauss = (d2: number, s: number) => Math.exp(-d2 / (s * s));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Река у Сталинграда: ось русла (по dz) в зависимости от dx — излучина. */
export const volgaZ = (dx: number) => -1.45 + 0.35 * Math.sin(dx * 0.7);

/** Высота зоны узла в его локальных координатах (dx, dz). */
function zoneHeight(id: DioramaNode['id'], dx: number, dz: number): number {
  switch (id) {
    case 'moscow':
      // Заснеженная равнина: ровная площадка у стены, пологие холмы с лесом позади
      return (
        0.2 +
        0.4 * gauss((dx + 1.7) ** 2 + (dz + 2.1) ** 2, 1.5) +
        0.3 * gauss((dx - 2) ** 2 + (dz + 2.3) ** 2, 1.3)
      );
    case 'midway': {
      // Океан, кольцевой риф и остров с взлётной полосой
      const ar = Math.hypot(dx - 0.4, (dz + 0.9) * 1.2);
      let h = -0.45 + 0.47 * gauss((ar - 1.25) ** 2, 0.26);
      if (ar < 1.25) h = Math.max(h, -0.12);
      const isl = 1 - (((dx - 0.45) / 0.85) ** 2 + ((dz + 0.6) / 0.28) ** 2);
      if (isl > 0) h = Math.max(h, -0.1 + 0.18 * Math.min(1, isl * 3));
      return h;
    }
    case 'stalingrad': {
      // Высокий правый берег с городом, излучина Волги, низкий левый берег
      const d = Math.abs(dz - volgaZ(dx));
      const bank = dz > volgaZ(dx) ? 0.22 : 0.12;
      return lerp(-0.45, bank, smoothstep(0.55, 0.95, d));
    }
    case 'kursk':
      // Всхолмлённая степь
      return 0.26 + 0.14 * Math.sin(dx * 1.1 + 0.6) * Math.cos(dz * 0.9);
    case 'normandy': {
      // Море → отмель → пляж → скальный уступ → плато
      if (dz > 0.4) return lerp(0.04, -0.45, smoothstep(0.4, 1.7, dz));
      const cliff = 1 - smoothstep(-0.35, 0.08, dz);
      // Неровная кромка уступа: выступы и промоины вдоль берега
      const rough = 0.1 * Math.sin(dx * 6) + 0.05 * Math.sin(dx * 13 + 1);
      return lerp(0.04, 1.15, cliff) + rough * cliff * (1 - cliff) * 4;
    }
  }
}

const base = (x: number, z: number) =>
  0.22 + 0.1 * Math.sin(x * 0.5) * Math.cos(z * 0.45) + 0.05 * Math.sin(x * 1.3 + z * 0.9);

const ZONE = 2.8; // радиус влияния зоны узла (σ гауссова веса)
const BASE_WEIGHT = 0.02;

/** Смесь значений зон по весам расстояния до узлов; вдали от узлов — фон стола. */
function blend<T>(
  x: number,
  z: number,
  zone: (n: DioramaNode, dx: number, dz: number) => T,
  far: T,
  add: (acc: T, v: T, w: number) => T,
  scale: (acc: T, k: number) => T,
): T {
  let acc = scale(far, BASE_WEIGHT);
  let sum = BASE_WEIGHT;
  for (const n of NODES) {
    const dx = x - n.at[0];
    const dz = z - n.at[2];
    const w = gauss(dx * dx + dz * dz, ZONE);
    if (w < 1e-4) continue;
    acc = add(acc, zone(n, dx, dz), w);
    sum += w;
  }
  return scale(acc, 1 / sum);
}

/** Высота стола диорамы в мировых координатах — по ней ставятся модели. */
export function heightAt(x: number, z: number): number {
  return blend(
    x,
    z,
    (n, dx, dz) => zoneHeight(n.id, dx, dz),
    base(x, z),
    (a, v, w) => a + v * w,
    (a, k) => a * k,
  );
}

const hex = (h: number): Rgb => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const PAL = {
  ground: hex(0x5a5c48),
  snow: hex(0xcfc9bb),
  sand: hex(0xc4b289),
  seabed: hex(0x1d2a2c),
  lagoon: hex(0x4a6660),
  mud: hex(0x6f6555),
  steppe: hex(0x958656),
  grass: hex(0x5f6a45),
  rock: hex(0x5f5a51),
  rockLight: hex(0x8a8376),
};

function zoneColor(id: DioramaNode['id'], dx: number, dz: number, h: number): Rgb {
  if (h < SEA - 0.2) return PAL.seabed;
  switch (id) {
    case 'moscow':
      return PAL.snow;
    case 'midway':
      return h > SEA - 0.02 ? PAL.sand : PAL.lagoon;
    case 'stalingrad':
      return h < 0.15 ? PAL.mud : mixRgb(PAL.mud, PAL.snow, 0.35);
    case 'kursk':
      return mixRgb(PAL.steppe, PAL.grass, 0.5 + 0.5 * Math.sin(dx * 2.3 + dz * 1.7));
    case 'normandy':
      return dz > -0.05 ? PAL.sand : PAL.grass;
  }
}

const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

/** Цвет стола (sRGB 0…1): зона узла, на крутых склонах — камень. */
export function terrainColor(x: number, z: number): Rgb {
  const c = blend<Rgb>(
    x,
    z,
    (n, dx, dz) => zoneColor(n.id, dx, dz, zoneHeight(n.id, dx, dz)),
    heightAt(x, z) < SEA - 0.2 ? PAL.seabed : PAL.ground,
    (a, v, w) => [a[0] + v[0] * w, a[1] + v[1] * w, a[2] + v[2] * w],
    (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  );
  const e = 0.08;
  const slope =
    Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) /
    (2 * e);
  // Скала — горизонтальными пластами: светлые и тёмные слои по высоте
  const h = heightAt(x, z);
  const rock = mixRgb(PAL.rock, PAL.rockLight, 0.5 + 0.5 * Math.sin(h * 32));
  return mixRgb(c, rock, smoothstep(0.6, 1.4, slope));
}

/** Точка на дне или на суше (без учёта воды) в локальных координатах узла i. */
export function bedAt(i: number, dx: number, dz: number): Vec3 {
  const n = NODES[i] as DioramaNode;
  return [dx, heightAt(n.at[0] + dx, n.at[2] + dz), dz];
}

/** Точка на поверхности стола (на воде — на её уровне) в локальных координатах узла i. */
export function onGround(i: number, dx: number, dz: number, lift = 0): Vec3 {
  const n = NODES[i] as DioramaNode;
  return [dx, Math.max(SEA, heightAt(n.at[0] + dx, n.at[2] + dz)) + lift, dz];
}

/** Середина окна кампании i на шкале 0…1 — туда прокручивает переключатель (start + 8). */
export const nodeCenter = (i: number) => (SLIDE_START + i * SLIDE_LENGTH + 8) / 100;

const OVERVIEW = { pos: [0, 15, 19] as Vec3, target: [0, 0, 0] as Vec3 };
const CLOSE = { radius: 3.9, height: 2.1 };
const FAR = { radius: 10, height: 7.5 };

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
const smooth = (t: number) => t * t * (3 - 2 * t);
// Ракурс облёта: у каждого узла свой азимут, камера постепенно обходит макет
const azimuth = (i: number) => -0.6 + i * 0.3;

/** Камера при «макро-наезде» на узел i (или отъезде: k = 0 — вплотную, 1 — дальний план). */
function orbit(i: number, k: number, center: Vec3): Vec3 {
  const a = azimuth(i);
  const r = lerp(CLOSE.radius, FAR.radius, k);
  return [
    center[0] + Math.sin(a) * r,
    lerp(CLOSE.height, FAR.height, k),
    center[2] + Math.cos(a) * r,
  ];
}

// Точка взгляда — над моделью узла (своя высота у каждой: Спасская башня выше танков);
// макет оказывается в нижней части кадра, под подписями
const AIM_Y = [0.95, 0.4, 0.5, 0.3, 0.75];
const aim = (at: Vec3, y: number): Vec3 => [at[0], at[1] + y, at[2]];
const aimY = (i: number) => AIM_Y[i] ?? 0.5;

/** Положение камеры и точка взгляда для прогресса сцены p (0…1). */
export function cameraAt(p: number): { pos: Vec3; target: Vec3 } {
  const last = NODES.length - 1;
  const first = NODES[0] as DioramaNode;
  const end = NODES[last] as DioramaNode;
  if (p <= nodeCenter(0)) {
    // Вход: общий план макета → наезд на первую кампанию
    const t = smooth(clamp01(p / nodeCenter(0)));
    return {
      pos: mix(OVERVIEW.pos, orbit(0, 0, first.at), t),
      target: mix(OVERVIEW.target, aim(first.at, aimY(0)), t),
    };
  }
  if (p >= nodeCenter(last)) {
    // Выход: отъезд с последней кампании на общий план
    const t = smooth(clamp01((p - nodeCenter(last)) / (1 - nodeCenter(last))));
    return {
      pos: mix(orbit(last, 0, end.at), OVERVIEW.pos, t),
      target: mix(aim(end.at, aimY(last)), OVERVIEW.target, t),
    };
  }
  // Перелёт между соседними узлами: середина пути — дальний план, у узла — вплотную
  const i = Math.min(last - 1, Math.floor((p - nodeCenter(0)) / (SLIDE_LENGTH / 100)));
  const s = clamp01((p - nodeCenter(i)) / (nodeCenter(i + 1) - nodeCenter(i)));
  const a = (NODES[i] as DioramaNode).at;
  const b = (NODES[i + 1] as DioramaNode).at;
  const center = mix(a, b, smooth(s));
  const k = Math.sin(Math.PI * s);
  const pos = orbit(i, k, center);
  // Азимут плавно переходит к следующему узлу
  const next = orbit(i + 1, k, center);
  return {
    pos: mix(pos, next, smooth(s)),
    target: aim(center, lerp(aimY(i), aimY(i + 1), smooth(s))),
  };
}
