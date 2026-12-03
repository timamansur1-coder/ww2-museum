import { CAMPAIGNS, SLIDE_LENGTH, SLIDE_START } from './timeline';

/**
 * Условный 3D-макет «Пять решающих кампаний» (Этап 5.5): раскладка узлов и путь камеры.
 * Без импорта three — модуль попадает и в тесты, и в ленивый чанк диорамы.
 * Узлы стоят по дуге в хронологическом порядке: это макет-экспозиция, а не карта.
 */
export type Vec3 = [x: number, y: number, z: number];

type Shape = 'box' | 'cylinder' | 'cone';

/** Деталь силуэта ориентира: примитив, размеры (box: ш×в×г; cylinder/cone: r, h) и позиция над узлом. */
export interface Part {
  shape: Shape;
  size: Vec3;
  at: Vec3;
}

export interface DioramaNode {
  id: (typeof CAMPAIGNS)[number]['id'];
  at: Vec3;
  /** Направление условного рубежа (рад.); стрелка удара — поперёк него */
  front: number;
  landmark: Part[];
}

const tower = (x: number, z: number, h: number): Part[] => [
  { shape: 'box', size: [0.32, h, 0.32], at: [x, h / 2, z] },
  { shape: 'cone', size: [0.28, 0.6, 0], at: [x, h + 0.3, z] },
];

export const NODES: readonly DioramaNode[] = [
  // Москва: башни-шатры
  {
    id: 'moscow',
    at: [-9, 0, 2],
    front: 0.3,
    landmark: [...tower(-0.5, -0.4, 1.1), ...tower(0.2, -0.6, 1.5), ...tower(0.8, -0.3, 0.9)],
  },
  // Мидуэй: силуэт авианосца
  {
    id: 'midway',
    at: [-4.5, 0, -2.5],
    front: -0.4,
    landmark: [
      { shape: 'box', size: [2, 0.14, 0.42], at: [0, 0.2, -0.4] },
      { shape: 'box', size: [0.16, 0.34, 0.12], at: [0.45, 0.44, -0.55] },
    ],
  },
  // Сталинград: заводской корпус с трубами
  {
    id: 'stalingrad',
    at: [0, 0, 1.5],
    front: 1.2,
    landmark: [
      { shape: 'box', size: [1.3, 0.5, 0.7], at: [-0.2, 0.25, -0.5] },
      { shape: 'cylinder', size: [0.08, 1.2, 0], at: [-0.6, 0.6, -0.6] },
      { shape: 'cylinder', size: [0.08, 1.4, 0], at: [-0.25, 0.7, -0.6] },
      { shape: 'cylinder', size: [0.08, 1.1, 0], at: [0.1, 0.55, -0.6] },
    ],
  },
  // Курск: колокольня и условные знаки танковых соединений клином
  {
    id: 'kursk',
    at: [4.5, 0, -2],
    front: -0.2,
    landmark: [
      ...tower(-0.7, -0.5, 1),
      { shape: 'box', size: [0.34, 0.12, 0.22], at: [0.3, 0.06, 0.1] },
      { shape: 'box', size: [0.34, 0.12, 0.22], at: [0.7, 0.06, -0.25] },
      { shape: 'box', size: [0.34, 0.12, 0.22], at: [0.7, 0.06, 0.45] },
    ],
  },
  // Нормандия: береговой уступ и десантные катера
  {
    id: 'normandy',
    at: [9, 0, 1.5],
    front: 0,
    landmark: [
      { shape: 'box', size: [2, 0.45, 0.5], at: [0, 0.22, -0.7] },
      { shape: 'box', size: [0.22, 0.08, 0.4], at: [-0.6, 0.04, 0.6] },
      { shape: 'box', size: [0.22, 0.08, 0.4], at: [0, 0.04, 0.75] },
      { shape: 'box', size: [0.22, 0.08, 0.4], at: [0.6, 0.04, 0.6] },
    ],
  },
];

/** Середина окна кампании i на шкале 0…1 — туда прокручивает переключатель (start + 8). */
export const nodeCenter = (i: number) => (SLIDE_START + i * SLIDE_LENGTH + 8) / 100;

const OVERVIEW = { pos: [0, 15, 19] as Vec3, target: [0, 0, 0] as Vec3 };
const CLOSE = { radius: 6.2, height: 3.8 };
const FAR = { radius: 10, height: 7.5 };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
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

// Точка взгляда выше узла: узел оказывается в нижней части кадра, под подписями
const aim = (at: Vec3): Vec3 => [at[0], at[1] + 0.9, at[2]];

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
      target: mix(OVERVIEW.target, aim(first.at), t),
    };
  }
  if (p >= nodeCenter(last)) {
    // Выход: отъезд с последней кампании на общий план
    const t = smooth(clamp01((p - nodeCenter(last)) / (1 - nodeCenter(last))));
    return {
      pos: mix(orbit(last, 0, end.at), OVERVIEW.pos, t),
      target: mix(aim(end.at), OVERVIEW.target, t),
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
  return { pos: mix(pos, next, smooth(s)), target: aim(center) };
}
