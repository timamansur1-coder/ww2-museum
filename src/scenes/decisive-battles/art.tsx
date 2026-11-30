// Векторные силуэты сцены decisive-battles: обобщённые, без изображения ранений и гибели (план 8.4).
// Только статичная геометрия; движение — transform/opacity обёрток слоёв.

const AIRCRAFT = 'M0 6L14 5L18 0H21L19 5H30L32 3H34L33 6L34 9H32L30 7H19L21 12H18L14 7Z';
const TANK = 'M0 40L10 30H110L120 40L112 50H8ZM35 30L40 18H75L82 30ZM75 21H120V25H75Z';
const SOLDIER =
  'M8 4A5 4 0 0 1 18 4L19 6H7ZM9 7H16L18 24H8ZM9 24L5 40H8.5L12.5 29L15 40H18.5L16 24ZM3 13L22 2L23 3.6L4 14.6Z';

const svgProps = { viewBox: '0 0 1200 400', preserveAspectRatio: 'xMidYMax slice' } as const;

export function SkyArt({ className }: { className: string | undefined }) {
  return (
    <svg {...svgProps} className={className}>
      {[
        [180, 70, 1.4],
        [260, 95, 1],
        [880, 50, 1.2],
      ].map(([x, y, s]) => (
        <path key={x} d={AIRCRAFT} transform={`translate(${x} ${y}) scale(${s})`} />
      ))}
    </svg>
  );
}

export function RidgeArt({ className }: { className: string | undefined }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M0 262C120 222 200 242 300 212C420 177 520 232 640 202C760 172 860 222 980 192C1080 172 1150 202 1200 192V400H0Z" />
    </svg>
  );
}

export function VehiclesArt({ className }: { className: string | undefined }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M0 300C300 288 900 288 1200 300V400H0Z" />
      {[
        [60, 200, 2],
        [500, 220, 1.6],
        [860, 190, 2.2],
      ].map(([x, y, s]) => (
        <path key={x} d={TANK} transform={`translate(${x} ${y}) scale(${s})`} />
      ))}
    </svg>
  );
}

export function InfantryArt({ className }: { className: string | undefined }) {
  return (
    <svg {...svgProps} className={className}>
      {[40, 120, 330, 410, 490, 700, 780, 1000, 1080].map((x, i) => (
        <path key={x} d={SOLDIER} transform={`translate(${x} ${222 + (i % 2) * 8}) scale(2.3)`} />
      ))}
    </svg>
  );
}

/** Передний план: рельеф, линия окопа и колья проволочного заграждения. */
export function ForegroundArt({ className }: { className: string | undefined }) {
  const stakes = [40, 150, 260, 370, 830, 940, 1050, 1160];
  return (
    <svg {...svgProps} className={className}>
      <path d="M0 336C200 316 360 356 600 336C820 320 1000 352 1200 332V400H0Z" />
      <path d="M470 352C540 344 660 344 730 352" data-line="" />
      {stakes.map((x) => (
        <path key={x} d={`M${x} 336l-8 -34m8 34l8 -34`} data-line="" />
      ))}
      <path
        d={`M40 312${stakes
          .slice(1, 4)
          .map((x) => `Q${x - 55} 326 ${x} 312`)
          .join('')}M830 312${stakes
          .slice(5)
          .map((x) => `Q${x - 55} 326 ${x} 312`)
          .join('')}`}
        data-line=""
      />
    </svg>
  );
}
