import type { WarEvent } from '../../types/history';

/** Приглушённая музейная палитра флагов: те же тона, что в токенах сайта. */
const P = {
  white: '#cfc8b8',
  black: '#2e2d29',
  red: '#8a3a31',
  blue: '#34426a',
  navy: '#2b3554',
  green: '#46603f',
  gold: '#b39450',
  sovietRed: '#a24a33', // тёплый терракотово-алый
  reichRed: '#7a2f2c', // тёмный бордово-красный — отличим от СССР
  sunRed: '#9a3d32',
};

/** Флаг: размеры полотнища (пропорции) и содержимое SVG в этих координатах. */
interface Flag {
  w: number;
  h: number;
  body: string;
}

const n = (v: number) => +v.toFixed(2);

/** Звезда с `rays` лучами: вершины на радиусе `r`, впадины на `r * inner`, первый луч вверх. */
function star(cx: number, cy: number, r: number, rays = 5, inner = 0.382) {
  const pts = Array.from({ length: rays * 2 }, (_, i) => {
    const a = (Math.PI * i) / rays - Math.PI / 2;
    const rr = i % 2 ? r * inner : r;
    return `${n(cx + rr * Math.cos(a))},${n(cy + rr * Math.sin(a))}`;
  });
  return `M${pts.join('L')}Z`;
}

/** СССР, 1936–1955: красное полотнище 1:2; у древка вверху — золотые серп и молот, над ними красная звезда в золотой кайме. */
const USSR: Flag = {
  w: 120,
  h: 60,
  body:
    `<rect width="120" height="60" fill="${P.sovietRed}"/>` +
    `<path d="${star(20, 7.5, 4)}" fill="${P.sovietRed}" stroke="${P.gold}" stroke-width="0.9" stroke-linejoin="round"/>` +
    // серп и молот (схема): рукоять молота из правого нижнего угла к бойку вверху слева, серп охватывает его
    `<g transform="translate(12.5 13) scale(1.5)" fill="none" stroke="${P.gold}" stroke-linecap="round">` +
    `<path d="M3.4,3.4 L9,9" stroke-width="1.1"/>` +
    `<path d="M1.8,4.8 L4.8,1.8" stroke-width="1.8" stroke-linecap="butt"/>` +
    `<path d="M2.6,8.2 A4.4,4.4 0 1 0 2.2,1.9" stroke-width="1.1"/>` +
    `<path d="M2.6,8.2 L1.2,9.6" stroke-width="1.5"/>` +
    `</g>`,
};

/** Свастика на сетке 5×5 (строки сверху вниз); на флаге стоит на углу — повёрнута на 45°. */
const CROSS = ['x.xxx', 'x.x..', 'xxxxx', '..x.x', 'xxx.x'];

/** Германия, 1935–1945: красное полотнище 3:5, белый круг, чёрная свастика под 45°. */
const GERMANY: Flag = {
  w: 50,
  h: 30,
  body: (() => {
    const cells = CROSS.flatMap((line, row) =>
      [...line].map((c, col) =>
        c === 'x' ? `<rect x="${col}" y="${row}" width="1.02" height="1.02"/>` : '',
      ),
    ).join('');
    // круг — 3/4 высоты; крест вписан в круг (полудиагональ 2,5√2 клетки < радиуса)
    return (
      `<rect width="50" height="30" fill="${P.reichRed}"/>` +
      `<circle cx="25" cy="15" r="11.25" fill="${P.white}"/>` +
      `<g fill="${P.black}" transform="translate(25 15) rotate(45) scale(2.8) translate(-2.5 -2.5)">${cells}</g>`
    );
  })(),
};

/** США, 1912–1959: 10:19, 13 полос (7 красных, 6 белых), синий кантон на 7 полос с 48 звёздами — 6 рядов по 8. */
const USA: Flag = {
  w: 190,
  h: 100,
  body: (() => {
    const s = 100 / 13;
    const stripes = Array.from({ length: 13 }, (_, i) =>
      i % 2 ? '' : `<rect y="${n(i * s)}" width="190" height="${n(s)}"/>`,
    ).join('');
    const cw = 76; // кантон — 0,76 высоты флага
    const ch = 7 * s;
    const stars = Array.from({ length: 48 }, (_, i) =>
      star(((i % 8) + 0.5) * (cw / 8), (Math.floor(i / 8) + 0.5) * (ch / 6), 3.08),
    ).join('');
    return (
      `<rect width="190" height="100" fill="${P.white}"/>` +
      `<g fill="${P.red}">${stripes}</g>` +
      `<rect width="${cw}" height="${n(ch)}" fill="${P.blue}"/>` +
      `<path d="${stars}" fill="${P.white}"/>`
    );
  })(),
};

/** Великобритания, Union Flag 1:2: кресты св. Андрея, св. Патрика (со смещением) и св. Георгия с белой каймой. */
const UK: Flag = {
  w: 60,
  h: 30,
  body:
    `<clipPath id="uk-s"><path d="M0,0V30H60V0Z"/></clipPath>` +
    `<clipPath id="uk-t"><path d="M30,15H60V30ZV30H0ZH0V0ZV0H60Z"/></clipPath>` +
    `<g clip-path="url(#uk-s)">` +
    `<path d="M0,0V30H60V0Z" fill="${P.navy}"/>` +
    `<path d="M0,0L60,30M60,0L0,30" stroke="${P.white}" stroke-width="6"/>` +
    `<path d="M0,0L60,30M60,0L0,30" clip-path="url(#uk-t)" stroke="${P.red}" stroke-width="4"/>` +
    `<path d="M30,0V30M0,15H60" stroke="${P.white}" stroke-width="10"/>` +
    `<path d="M30,0V30M0,15H60" stroke="${P.red}" stroke-width="6"/>` +
    `</g>`,
};

/** Франция: 2:3, вертикальный триколор — синий у древка, белый, красный. */
const FRANCE: Flag = {
  w: 3,
  h: 2,
  body:
    `<rect width="1" height="2" fill="${P.blue}"/>` +
    `<rect x="1" width="1" height="2" fill="${P.white}"/>` +
    `<rect x="2" width="1" height="2" fill="${P.red}"/>`,
};

/** Королевство Италия: 2:3, зелёный-белый-красный, в центре — Савойский щит (красный, белый крест, синяя кайма) под короной. */
const ITALY: Flag = {
  w: 150,
  h: 100,
  body:
    `<rect width="50" height="100" fill="${P.green}"/>` +
    `<rect x="50" width="50" height="100" fill="${P.white}"/>` +
    `<rect x="100" width="50" height="100" fill="${P.red}"/>` +
    `<clipPath id="it-s"><path d="M-10,-13H10V2Q10,11 0,13Q-10,11 -10,2Z"/></clipPath>` +
    `<g transform="translate(75 56)">` +
    `<path d="M-12,-15H12V3Q12,13 0,15Q-12,13 -12,3Z" fill="${P.blue}"/>` +
    `<g clip-path="url(#it-s)"><rect x="-10" y="-13" width="20" height="26" fill="${P.red}"/>` +
    `<rect x="-2" y="-13" width="4" height="26" fill="${P.white}"/>` +
    `<rect x="-10" y="-4" width="20" height="4" fill="${P.white}"/></g>` +
    // корона (схема): обруч и зубцы
    `<path d="M-9,-17V-25L-5,-21L0,-28L5,-21L9,-25V-17Z" fill="${P.gold}"/>` +
    `</g>`,
};

/** Япония, Хиномару по постановлению 1870 г.: 7:10, красный диск — 3/5 высоты, смещён к древку на 1/100 длины. */
const JAPAN: Flag = {
  w: 100,
  h: 70,
  body: `<rect width="100" height="70" fill="${P.white}"/><circle cx="49" cy="35" r="21" fill="${P.sunRed}"/>`,
};

/** Китайская Республика, 1928–1949: 2:3, красное полотнище, синий кантон (¼ площади), белое солнце с 12 лучами. */
const CHINA: Flag = {
  w: 240,
  h: 160,
  body:
    `<rect width="240" height="160" fill="${P.red}"/>` +
    `<rect width="120" height="80" fill="${P.blue}"/>` +
    `<path d="${star(60, 40, 30, 12, 17 / 30)}" fill="${P.white}"/>` +
    `<circle cx="60" cy="40" r="17" fill="${P.blue}"/>` +
    `<circle cx="60" cy="40" r="15" fill="${P.white}"/>`,
};

/**
 * Держатели территорий на схеме: исторический государственный флаг 1939–1945 гг. (по ТЗ владельца,
 * F5-03b) и цвет заливки территории. Цвета приглушены в палитре сайта; мелкие детали гербов на
 * масштабе карты схематичны. Сверка — `docs/F5-03-map-timeline-check.md`, раздел 3.
 */
export const HOLDERS = [
  { id: 'germany', label: 'Германия и оккупированное', fill: P.reichRed, flag: GERMANY },
  { id: 'italy', label: 'Италия', fill: P.green, flag: ITALY },
  { id: 'japan', label: 'Япония и оккупированное', fill: '#a8a193', flag: JAPAN },
  { id: 'ussr', label: 'СССР', fill: P.sovietRed, flag: USSR },
  { id: 'uk', label: 'Великобритания', fill: P.navy, flag: UK },
  { id: 'usa', label: 'США', fill: P.blue, flag: USA },
  { id: 'france', label: 'Франция', fill: '#56627d', flag: FRANCE },
  { id: 'china', label: 'Китай (свободная часть)', fill: '#3b4a6e', flag: CHINA },
] as const satisfies readonly { id: string; label: string; fill: string; flag: Flag }[];
export type Holder = (typeof HOLDERS)[number];

const svg = (w: number, h: number, viewBox: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${viewBox}">${body}</svg>`;
const dataUrl = (s: string) => `data:image/svg+xml,${encodeURIComponent(s)}`;

/** SVG флага держателя высотой `height` px (ширина — по пропорциям флага). */
export function flagSvg(h: Holder, height = 60): string {
  const { w, h: fh, body } = h.flag;
  return svg(n((height * w) / fh), height, `0 0 ${w} ${fh}`, body);
}

/** Флаг для легенды — data-URL для `<img>`. */
export const flagUrl = (h: Holder) => dataUrl(flagSvg(h, 40));

/** Высота значка флага на карте, CSS px; ширина — по пропорциям флага. */
export const ICON_H = 24;
/** Значок флага для карты: флаг в тёмной рамке 1 px; рисуется вдвое крупнее (`pixelRatio: 2`). */
export function iconSvg(h: Holder): string {
  const { w, h: fh, body } = h.flag;
  const fw = n((ICON_H * w) / fh);
  return svg(
    (fw + 2) * 2,
    (ICON_H + 2) * 2,
    `0 0 ${fw + 2} ${ICON_H + 2}`,
    `<rect width="${fw + 2}" height="${ICON_H + 2}" fill="#151513"/>` +
      `<svg x="1" y="1" width="${fw}" height="${ICON_H}" viewBox="0 0 ${w} ${fh}">${body}</svg>`,
  );
}
export const iconUrl = (h: Holder) => dataUrl(iconSvg(h));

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
