import type { WarEvent } from '../../types/history';

/**
 * Держатели территорий на схеме и их условные знаки. Полосы — приглушённые цвета государственных
 * флагов, без гербов и эмблем. Германия — исторический государственный флаг 1935–1945 гг. (решение
 * владельца на ревью F5-03) в той же приглушённой гамме; крупная плитка — редкий повтор.
 */
export const HOLDERS = [
  {
    id: 'germany',
    label: 'Германия и оккупированное',
    dir: 'flag',
    stripes: ['#8a3a31', '#cfc8b8', '#2e2d29'],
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

/** Свастика флага на сетке 5×5 (строки сверху вниз); на флаге повёрнута на 45°. */
const CROSS = ['x.xxx', 'x.x..', 'xxxxx', '..x.x', 'xxx.x'];
const inCross = (col: number, row: number) => CROSS[row]?.[col] === 'x';
/** Клетка сетки — доля радиуса круга: повёрнутый крест (полудиагональ 2,5√2 клетки) входит в круг. */
const CELL = 0.26;

/** CSS-образец для легенды — тот же рисунок, что и на карте. */
export function swatch(h: Holder): string {
  if (h.dir === 'flag') {
    const [field, disc, cross] = h.stripes;
    const cells = CROSS.flatMap((line, row) =>
      [...line].map((c, col) =>
        c === 'x' ? `<rect x="${col}" y="${row}" width="1.02" height="1.02"/>` : '',
      ),
    ).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 30"><rect width="50" height="30" fill="${field}"/><circle cx="25" cy="15" r="9" fill="${disc}"/><g fill="${cross}" transform="translate(25 15) rotate(45) scale(${9 * CELL}) translate(-2.5 -2.5)">${cells}</g></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / cover no-repeat`;
  }
  const angle = { h: '180deg', v: '90deg', d: '135deg' }[h.dir];
  const step = 100 / h.stripes.length;
  const stops = h.stripes.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(', ');
  return `repeating-linear-gradient(${angle}, ${stops})`;
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** Плитка RGBA для `map.addImage` (fill-pattern): полосы 16×16, флаг Германии 80×80. */
export function patternTile(h: Holder) {
  const colors = h.stripes.map(hex);
  if (h.dir === 'flag') return flagTile(colors, 80);
  const size = 16;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const t = h.dir === 'h' ? y : h.dir === 'v' ? x : (x + y) % size;
      const [r = 0, g = 0, b = 0] = colors[Math.floor((t * colors.length) / size)] ?? [];
      data.set([r, g, b, 255], (y * size + x) * 4);
    }
  return { width: size, height: size, data };
}

/** Красное поле, белый круг, чёрная свастика под 45°; сглаживание — 4×4 отсчёта на пиксель. */
function flagTile(colors: number[][], size: number) {
  const data = new Uint8Array(size * size * 4);
  const r = size * 0.16;
  const k = Math.SQRT1_2 / (r * CELL);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < 4; sy++)
        for (let sx = 0; sx < 4; sx++) {
          const dx = x + (sx + 0.5) / 4 - size / 2;
          const dy = y + (sy + 0.5) / 4 - size / 2;
          const col = Math.floor((dx + dy) * k + 2.5);
          const row = Math.floor((dy - dx) * k + 2.5);
          const i = inCross(col, row) ? 2 : dx * dx + dy * dy < r * r ? 1 : 0;
          const c = colors[i] ?? [0, 0, 0];
          for (let j = 0; j < 3; j++) acc[j] = (acc[j] ?? 0) + (c[j] ?? 0) / 16;
        }
      data.set([...acc.map(Math.round), 255], (y * size + x) * 4);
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
