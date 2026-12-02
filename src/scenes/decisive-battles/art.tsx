// Векторная графика сцены decisive-battles в стилистике музейной литографии: тёмный силуэт,
// перьевая штриховка (#db-hatch) и световые канты (data-edge). Без ранений и гибели (план 8.4).
// Каждый слой parallax содержит 5 групп data-part="art-i" — по одной на кампанию;
// таймлайн сменяет их вместе с подписями. Только статичная геометрия.
import type { ReactNode } from 'react';
import { Soldier } from './soldier';

const svgProps = { viewBox: '0 0 1200 400', preserveAspectRatio: 'xMidYMax slice' } as const;

/** Общие узоры штриховки: один раз на сцену (id уникален — сцена на странице одна). */
export function ArtDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <defs>
        <pattern
          id="db-hatch"
          width="3"
          height="3"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="3"
            stroke="#c9c1ae"
            strokeOpacity="0.22"
            strokeWidth="0.7"
          />
        </pattern>
        <pattern
          id="db-hatch-wide"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-20)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="6"
            stroke="#c9c1ae"
            strokeOpacity="0.16"
            strokeWidth="0.8"
          />
        </pattern>
      </defs>
    </svg>
  );
}

/** Силуэт + наложенная штриховка (тень гравюры). */
function Shade({ d, wide }: { d: string; wide?: boolean }) {
  return (
    <>
      <path d={d} />
      <path d={d} fill={`url(#${wide ? 'db-hatch-wide' : 'db-hatch'})`} />
    </>
  );
}

const at = (x: number, y: number, s = 1, flip = false) =>
  `translate(${x} ${y}) scale(${flip ? -s : s} ${s})`;

// ——— Техника ———

/** Т-34: наклонный лобовой лист, шестигранная башня, пять опорных катков. */
function T34({ x, y, s = 1, flip }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={at(x, y, s, flip)}>
      <path d="M4 -2H114Q121 -8 116 -15H6Q-1 -8 4 -2Z" />
      {[16, 36, 56, 76, 96].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={-8.5} r={6.6} fill="url(#db-hatch)" />
          <circle cx={cx} cy={-8.5} r={2} data-edge="" />
        </g>
      ))}
      <Shade d="M2 -15L13 -28H86L119 -16V-15Z" />
      <Shade d="M30 -28L36 -41H69L78 -28Z" />
      <path d="M44 -41h9v-3h-9Z" />
      <path d="M76 -36.5H113V-33.6H76Z" />
      <path d="M13 -28H86L119 -16" data-edge="" />
    </g>
  );
}

/** Обобщённый танк дальнего плана (клин), без опознавательных знаков. */
function DistantTank({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={at(x, y, s, true)}>
      <path d="M2 0H62Q66 -5 62 -9H4Q-1 -5 2 0ZM6 -9L10 -17H56L60 -9ZM22 -17V-24H44L46 -17ZM44 -22H70V-20H44Z" />
    </g>
  );
}

/** Дивизионная пушка: щит, ствол с дульным тормозом, колесо со спицами, раздвинутые станины. */
function FieldGun({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={at(x, y, s)}>
      <path d="M-30 0L4 -10M-24 2L6 -8" stroke="currentColor" strokeWidth={2.4} />
      <Shade d="M2 -30L18 -32L20 -6L4 -4Z" />
      <path d="M14 -22H58V-19H14ZM56 -23.5H62V-17.5H56Z" />
      <circle cx={8} cy={-8} r={9} fill="url(#db-hatch)" stroke="currentColor" strokeWidth={2} />
      {[0, 45, 90, 135].map((a) => (
        <path
          key={a}
          d="M0 -8.5V8.5"
          transform={`translate(8 -8) rotate(${a})`}
          stroke="currentColor"
          strokeWidth={0.8}
        />
      ))}
    </g>
  );
}

/** Авианосец: полётная палуба со свесами, «остров» с мачтой, самолёты на палубе. */
function Carrier({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={at(x, y, s)}>
      <Shade d="M0 0H296L308 -14H-6Z" wide />
      <path d="M-12 -14H316L311 -19H-9Z" />
      <path d="M206 -19V-36H222V-19ZM212 -36V-52M206 -46H220M209 -41H219" stroke="currentColor" />
      {[40, 70, 100, 130].map((px) => (
        <path key={px} d={`M${px} -20h10l2 -2h-14z`} />
      ))}
      <path d="M-6 -14H308" data-edge="" />
    </g>
  );
}

/** Пикирующий бомбардировщик в отвесном пике. */
function DiveBomber({ x, y, s = 1, a = 58 }: { x: number; y: number; s?: number; a?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
      <path d="M0 0L34 -2L39 0L34 2ZM13 -1H20V-19H13ZM13 1H20V19H13ZM1 -1H5V-7H1ZM1 1H5V7H1Z" />
      <path d="M6 -1.4H30M13 -19V19" data-edge="" />
    </g>
  );
}

/** Транспортный самолёт дальнего плана. */
function Transport({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={at(x, y, s)}
      d="M0 0L44 -2L50 0L44 2ZM18 -1L24 -22H29L27 -1ZM18 1L24 22H29L27 1ZM2 -1L-4 -8H0L6 -1ZM2 1L-4 8H0L6 1Z"
    />
  );
}

/** Аэростат заграждения с оперением и тросом. */
function Balloon({
  x,
  y,
  s = 1,
  ground = 400,
}: {
  x: number;
  y: number;
  s?: number;
  ground?: number;
}) {
  return (
    <g>
      <g transform={at(x, y, s)}>
        <Shade d="M-26 0A26 11 0 1 0 26 0A26 11 0 1 0 -26 0ZM-22 -2L-34 -12L-30 0L-34 10L-22 2Z" />
        <path d="M-20 -6Q0 -12 20 -6" data-edge="" />
      </g>
      <path d={`M${x} ${y + 11 * s}L${x - 14} ${ground}`} data-line="" />
    </g>
  );
}

/** Десантный катер LCVP: аппарель в носу, каски десанта над бортом, рулевой на корме. */
function Lcvp({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={at(x, y, s)}>
      <Shade d="M0 0H58L64 -18H-2L-6 -8Z" />
      <path d="M58 0H64V-20H58Z" />
      {[10, 18, 26, 34, 42, 50].map((hx) => (
        <path key={hx} d={`M${hx - 3.5} -18A3.5 3.6 0 0 1 ${hx + 3.5} -18Z`} />
      ))}
      <path d="M2 -18V-26H8V-18Z" />
      <path d="M-6 2Q20 -3 40 2T72 2" data-edge="" />
    </g>
  );
}

// ——— Укрепления и пейзаж ———

/** Противотанковый «ёж»: три сваренные балки. */
function Hedgehog({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={at(x, y, s)} stroke="currentColor" strokeWidth={4} strokeLinecap="square">
      <path d="M-14 0L12 -26M-12 -26L14 0M-2 2L2 -30" />
      <path d="M-13 -1L11 -25" data-edge="" strokeWidth={0.8} />
    </g>
  );
}

/** «Зубы дракона»: ряд бетонных пирамид, освещённая грань заштрихована. */
function DragonTeeth({ x, y, n, s = 1 }: { x: number; y: number; n: number; s?: number }) {
  return (
    <g transform={at(x, y, s)}>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${i * 26} 0)`}>
          <path d="M0 0L10 -20L20 0Z" />
          <path d="M10 -20L20 0H12Z" fill="url(#db-hatch)" />
        </g>
      ))}
    </g>
  );
}

/** Ель: ярусы ветвей. */
function Fir({ x, y, h }: { x: number; y: number; h: number }) {
  const w = h * 0.42;
  const tiers = [0, 0.28, 0.52, 0.72];
  const d = tiers
    .map((k) => {
      const top = y - h + k * h;
      const half = (w / 2) * (0.45 + k * 0.75);
      return `M${x} ${top}L${x - half} ${top + h * 0.34}H${x + half}Z`;
    })
    .join('');
  return <path d={`${d}M${x - 2} ${y - h * 0.1}h4V${y}h-4Z`} />;
}

/** Разрушенный заводской корпус: рваный верх, пустые проёмы окон (evenodd). */
function Ruin({ x, w, h, ground }: { x: number; w: number; h: number; ground: number }) {
  const top = ground - h;
  const jag = `L${x + w} ${top + h * 0.18}L${x + w * 0.8} ${top + h * 0.05}L${x + w * 0.62} ${top + h * 0.3}L${x + w * 0.45} ${top}L${x + w * 0.2} ${top + h * 0.22}L${x} ${top + h * 0.08}`;
  const windows: string[] = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < Math.floor(w / 22); c++) {
      const wx = x + 8 + c * 22;
      const wy = top + h * 0.4 + r * 22;
      if (wy + 12 < ground - 6) windows.push(`M${wx} ${wy}h9v12h-9Z`);
    }
  return (
    <g>
      <path d={`M${x} ${ground}H${x + w}${jag}Z${windows.join('')}`} fillRule="evenodd" />
      <path d={`M${x} ${ground}H${x + w}${jag}Z`} fill="url(#db-hatch-wide)" />
    </g>
  );
}

/** Ферма моста с обрушенным пролётом. */
function BrokenBridge({ x, y }: { x: number; y: number }) {
  const truss = (x0: number, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = x0 + i * 30;
      return `M${a} ${y}L${a + 15} ${y - 26}L${a + 30} ${y}M${a + 15} ${y - 26}H${a + 45}`;
    }).join('');
  return (
    <g stroke="currentColor" fill="none" strokeWidth={3}>
      <path d={`${truss(x, 4)}M${x} ${y}H${x + 120}`} />
      <path d={`M${x + 120} ${y}L${x + 150} ${y + 40}L${x + 165} ${y + 52}`} strokeWidth={3} />
      <path d={`${truss(x + 250, 3)}M${x + 250} ${y}H${x + 340}`} />
      <path d={`M${x + 250} ${y}L${x + 228} ${y + 46}`} />
      <path
        d={`M${x - 6} ${y}V${y + 90}H${x + 6}V${y}M${x + 334} ${y}V${y + 90}`}
        strokeWidth={8}
      />
    </g>
  );
}

const SNOW = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 173) % 1200,
  y: (i * 89) % 300,
  r: 0.8 + ((i * 7) % 3) * 0.5,
}));

/** Обёртка группы кампании: её прозрачностью управляет таймлайн. */
const Art = ({ i, children }: { i: number; children: ReactNode }) => (
  <g data-part={`art-${i}`}>{children}</g>
);

// ——— Слои ———

export function SkyArt({ className }: { className: string | undefined }) {
  return (
    <svg {...svgProps} className={className}>
      <Art i={0}>
        {SNOW.map((f) => (
          <circle key={`${f.x}-${f.y}`} cx={f.x} cy={f.y} r={f.r} data-snow="" />
        ))}
      </Art>
      <Art i={1}>
        <DiveBomber x={300} y={60} s={1.6} />
        <DiveBomber x={360} y={30} s={1.3} a={62} />
        <DiveBomber x={820} y={80} s={1.5} a={54} />
      </Art>
      <Art i={2}>{null}</Art>
      <Art i={3}>
        <Transport x={150} y={70} s={1.1} />
        <Transport x={880} y={50} s={0.9} />
      </Art>
      <Art i={4}>
        <Balloon x={240} y={90} s={1.2} ground={330} />
        <Balloon x={760} y={60} s={1} ground={320} />
        <Transport x={470} y={40} s={1} />
        <Transport x={560} y={58} s={0.8} />
      </Art>
    </svg>
  );
}

export function RidgeArt({ className }: { className: string | undefined }) {
  return (
    <svg {...svgProps} className={className}>
      <Art i={0}>
        {Array.from({ length: 26 }, (_, i) => (
          <Fir key={i} x={i * 48 + (i % 3) * 9} y={262 - (i % 4) * 6} h={70 + ((i * 37) % 40)} />
        ))}
        <path d="M0 262H1200V400H0Z" />
      </Art>
      <Art i={1}>
        <path d="M0 250H1200V400H0Z" />
        <path d="M0 250H1200" data-edge="" />
        <path d="M940 250h40l6 -6h-52z" />
      </Art>
      <Art i={2}>
        <Ruin x={60} w={150} h={120} ground={290} />
        <Ruin x={250} w={110} h={90} ground={290} />
        <path d="M400 290V150h14V170h-6V290Z" />
        <Ruin x={700} w={170} h={140} ground={290} />
        <path d="M920 290V130l14 12V290Z" />
        <path d="M0 290H1200V400H0Z" />
      </Art>
      <Art i={3}>
        <path d="M0 268C200 250 380 262 600 252C820 244 1000 258 1200 250V400H0Z" />
        {[
          [640, 244],
          [700, 236],
          [760, 244],
          [670, 252],
          [730, 252],
        ].map(([tx = 0, ty = 0]) => (
          <DistantTank key={`${tx}-${ty}`} x={tx} y={ty} s={0.85} />
        ))}
      </Art>
      <Art i={4}>
        <path d="M0 236C140 214 260 226 380 208C500 196 600 214 700 204V400H0Z" />
        <path d="M700 204C760 220 900 228 1200 236V400H700Z" fill="url(#db-hatch-wide)" />
        {[860, 960, 1060].map((sx) => (
          <path key={sx} d={`M${sx} 238h30l4 -5h-10v-6h-8v6h-20z`} />
        ))}
      </Art>
    </svg>
  );
}

export function VehiclesArt({ className }: { className: string | undefined }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M0 300C300 288 900 288 1200 300V400H0Z" />
      <Art i={0}>
        <T34 x={60} y={292} s={1.7} />
        <T34 x={520} y={300} s={1.35} />
        <T34 x={860} y={288} s={1.9} />
      </Art>
      <Art i={1}>
        <Carrier x={120} y={292} s={1.2} />
        <Carrier x={760} y={282} s={0.8} />
      </Art>
      <Art i={2}>
        <BrokenBridge x={420} y={222} />
        <Ruin x={40} w={120} h={110} ground={300} />
        <Ruin x={980} w={140} h={130} ground={300} />
      </Art>
      <Art i={3}>
        <FieldGun x={200} y={298} s={1.6} />
        <T34 x={620} y={296} s={1.5} flip />
        <FieldGun x={960} y={294} s={1.4} />
      </Art>
      <Art i={4}>
        <Lcvp x={100} y={300} s={2} />
        <Lcvp x={520} y={304} s={1.6} />
        <Lcvp x={880} y={298} s={2.2} />
      </Art>
    </svg>
  );
}

export function InfantryArt({ className }: { className: string | undefined }) {
  return (
    <svg {...svgProps} className={className}>
      <Art i={0}>
        <Soldier x={110} y={330} s={2.3} helmet="ssh40" pose="advance" gait={0} coat />
        <Soldier x={210} y={336} s={2.1} helmet="ssh40" pose="charge" gait={2} coat />
        <Soldier x={420} y={328} s={2.2} helmet="ssh40" pose="point" gait={1} coat />
        <Soldier x={700} y={334} s={2.4} helmet="ssh40" pose="advance" gait={2} coat />
        <Soldier x={1020} y={330} s={2.2} helmet="ssh40" pose="radio" gait={1} coat />
      </Art>
      <Art i={1}>{null}</Art>
      <Art i={2}>
        <Soldier x={180} y={334} s={2.3} helmet="ssh40" pose="smg" gait={3} />
        <Soldier x={260} y={330} s={2.2} helmet="ssh40" pose="smg" gait={2} />
        <Soldier x={760} y={336} s={2.4} helmet="ssh40" pose="charge" gait={0} />
        <Soldier x={860} y={332} s={2.2} helmet="ssh40" pose="smg" gait={3} />
      </Art>
      <Art i={3}>
        <Soldier x={140} y={336} s={2.3} helmet="ssh40" pose="binoculars" gait={1} />
        <Soldier x={230} y={338} s={2.2} helmet="ssh40" pose="radio" gait={3} />
        <Soldier x={820} y={334} s={2.3} helmet="ssh40" pose="advance" gait={0} />
        <Soldier x={900} y={338} s={2.2} helmet="ssh40" pose="advance" gait={2} />
      </Art>
      <Art i={4}>
        <Soldier x={260} y={338} s={2.3} helmet="m1" pose="advance" gait={0} />
        <Soldier x={340} y={342} s={2.2} helmet="m1" pose="advance" gait={2} />
        <Soldier x={640} y={336} s={2.4} helmet="m1" pose="charge" gait={1} />
        <Soldier x={1040} y={340} s={2.2} helmet="m1" pose="radio" gait={0} />
      </Art>
    </svg>
  );
}

/** Передний план: у каждой кампании свои укрепления и рельеф. */
export function ForegroundArt({ className }: { className: string | undefined }) {
  const stakes = [40, 150, 260, 370, 830, 940, 1050, 1160];
  const wire = `M40 312${stakes
    .slice(1, 4)
    .map((x) => `Q${x - 55} 326 ${x} 312`)
    .join('')}M830 312${stakes
    .slice(5)
    .map((x) => `Q${x - 55} 326 ${x} 312`)
    .join('')}`;
  return (
    <svg {...svgProps} className={className}>
      <Art i={0}>
        <path
          d="M0 340C200 322 380 352 600 338C820 324 1000 350 1200 334V400H0Z"
          data-snowfield=""
        />
        <Hedgehog x={140} y={344} s={1.6} />
        <Hedgehog x={330} y={350} s={1.3} />
        <Hedgehog x={880} y={344} s={1.7} />
        <Hedgehog x={1090} y={350} s={1.3} />
      </Art>
      <Art i={1}>
        <path d="M0 352Q60 340 120 352T240 352T360 352T480 352T600 352T720 352T840 352T960 352T1080 352T1200 352V400H0Z" />
        <path
          d="M0 352Q60 340 120 352T240 352T360 352T480 352T600 352T720 352T840 352T960 352T1080 352T1200 352"
          data-edge=""
        />
      </Art>
      <Art i={2}>
        <Shade d="M0 346L60 322L110 336L170 314L240 340L330 326L420 348L520 330L640 344L760 318L860 340L980 324L1080 342L1200 330V400H0Z" />
        <path d="M120 330l-10 -30M126 334l6 -34M780 322l-6 -28M1000 326l12 -26" data-line="" />
      </Art>
      <Art i={3}>
        <path d="M0 336C200 316 360 356 600 336C820 320 1000 352 1200 332V400H0Z" />
        {[470, 506, 542, 578, 614, 650, 686].map((bx) => (
          <path
            key={bx}
            d={`M${bx} 340q18 -12 36 0q-18 6 -36 0Z`}
            fill="url(#db-hatch)"
            stroke="currentColor"
          />
        ))}
        {stakes.map((x) => (
          <path key={x} d={`M${x} 336l-8 -34m8 34l8 -34`} data-line="" />
        ))}
        <path d={wire} data-line="" />
      </Art>
      <Art i={4}>
        <path d="M0 344C240 334 520 352 800 340C980 334 1100 346 1200 340V400H0Z" />
        <path
          d="M0 330Q80 322 160 330T320 330T480 330T640 330T800 330T960 330T1120 330T1280 330"
          data-edge=""
        />
        <Hedgehog x={150} y={336} s={1.5} />
        <Hedgehog x={420} y={340} s={1.2} />
        <DragonTeeth x={700} y={340} n={6} s={1.2} />
        <Hedgehog x={1110} y={338} s={1.6} />
      </Art>
    </svg>
  );
}
