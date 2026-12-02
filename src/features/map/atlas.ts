import type { WarEvent } from '../../types/history';

/**
 * Держатели территорий на схеме и их условные полосы. Цвета — приглушённые цвета государственных
 * флагов, без гербов и эмблем. Германия 1935–1945 гг. — нейтральная серая штриховка: национальным
 * флагом тогда был флаг со свастикой, а чёрно-бело-красный триколор сегодня служит символом
 * ультраправых — ни то ни другое в музейной схеме не воспроизводится.
 */
export const HOLDERS = [
  {
    id: 'germany',
    label: 'Германия и оккупированное',
    dir: 'd',
    stripes: ['#55524b', '#2e2d29'],
  },
  { id: 'italy', label: 'Италия', dir: 'v', stripes: ['#46603f', '#cfc8b8', '#8a3a31'] },
  {
    id: 'japan',
    label: 'Япония и оккупированное',
    dir: 'd',
    stripes: ['#cfc8b8', '#cfc8b8', '#9a3d32'],
  },
  { id: 'ussr', label: 'СССР', dir: 'h', stripes: ['#8a3a31', '#73302a'] },
  { id: 'uk', label: 'Великобритания', dir: 'd', stripes: ['#34426a', '#8a3a31', '#cfc8b8'] },
  { id: 'usa', label: 'США', dir: 'h', stripes: ['#8a3a31', '#cfc8b8', '#34426a'] },
  { id: 'france', label: 'Франция', dir: 'v', stripes: ['#34426a', '#cfc8b8', '#8a3a31'] },
  {
    id: 'china',
    label: 'Китай (свободная часть)',
    dir: 'h',
    stripes: ['#8a3a31', '#34426a'],
  },
] as const;
export type Holder = (typeof HOLDERS)[number];

/** CSS-образец полос для легенды — тот же рисунок, что и на карте. */
export function swatch(h: Holder): string {
  const angle = { h: '180deg', v: '90deg', d: '135deg' }[h.dir];
  const step = 100 / h.stripes.length;
  const stops = h.stripes.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(', ');
  return `repeating-linear-gradient(${angle}, ${stops})`;
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** Плитка 16×16 RGBA для `map.addImage` (fill-pattern). */
export function patternTile(h: Holder, size = 16) {
  const data = new Uint8Array(size * size * 4);
  const colors = h.stripes.map(hex);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const t = h.dir === 'h' ? y : h.dir === 'v' ? x : (x + y) % size;
      const [r = 0, g = 0, b = 0] = colors[Math.floor((t * colors.length) / size)] ?? [];
      data.set([r, g, b, 255], (y * size + x) * 4);
    }
  return { width: size, height: size, data };
}

/** Глава зала о событии (кнопка «Перейти в зал»); без записи — начало зала его раздела. */
const HALL_LINKS: Record<string, string> = {
  'invasion-of-poland': '/war#causes',
  'dunkirk-evacuation': '/war#course',
  'fall-of-france': '/war#course',
  'invasion-of-ussr': '/war#course',
  'siege-of-leningrad': '/kyrgyzstan#evacuation',
  'battle-of-moscow': '/war#battles',
  'pearl-harbor': '/war#course',
  'battle-of-midway': '/war#battles',
  'battle-of-stalingrad': '/war#battles',
  'battle-of-kursk': '/war#battles',
  'normandy-landings': '/war#battles',
  'auschwitz-liberation': '/holocaust#liberation',
  'surrender-reims': '/war#end',
  'surrender-karlshorst': '/war#end',
  hiroshima: '/nuclear#hiroshima',
  nagasaki: '/nuclear#nagasaki',
  'surrender-of-japan': '/war#end',
};

export const hallLink = (e: WarEvent) => HALL_LINKS[e.id] ?? `/${e.section}`;
