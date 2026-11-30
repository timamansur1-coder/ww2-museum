// Многосоставная фигура бойца в стилистике гравюры: части тела — штрихи с перьевой штриховкой.
// Обобщённо, без оружия в момент выстрела, ранений и гибели (план 8.4).
import type { ReactNode } from 'react';

export type Helmet = 'ssh40' | 'm1';
export type Pose = 'advance' | 'charge' | 'smg' | 'binoculars' | 'radio' | 'point';

interface Pt {
  x: number;
  y: number;
}

/** Фазы шага: [колено и стопа передней ноги, колено и стопа задней] относительно бедра. */
const GAITS: [Pt, Pt, Pt, Pt][] = [
  [
    { x: 7, y: 15 },
    { x: 13, y: 30 },
    { x: -5, y: 16 },
    { x: -13, y: 29 },
  ], // широкий шаг
  [
    { x: 5, y: 15 },
    { x: 4, y: 30 },
    { x: 0, y: 15 },
    { x: -6, y: 28 },
  ], // перенос ноги
  [
    { x: 9, y: 14 },
    { x: 12, y: 30 },
    { x: -7, y: 15 },
    { x: -16, y: 27 },
  ], // толчок
  [
    { x: 11, y: 9 },
    { x: 10, y: 22 },
    { x: -3, y: 20 },
    { x: -14, y: 22 },
  ], // на колене
];

/** Наклон корпуса вперёд, радианы. */
const LEAN: Record<Pose, number> = {
  advance: 0.25,
  charge: 0.45,
  smg: 0.6,
  binoculars: 0.05,
  radio: 0.15,
  point: 0.12,
};

const HELMETS: Record<Helmet, string> = {
  // СШ-40: купол с заметным напуском козырька и затыльника
  ssh40: 'M-6.4 1.6L-5.2 -0.2A5.3 5.1 0 0 1 5.2 -0.2L6.6 1.8L5.6 2.2L4.6 0.9H-4.6L-5.5 2Z',
  // M1: глубокий округлый купол и ровный край
  m1: 'M-6.3 1H6.3L5.6 -0.4A5.6 5.8 0 0 0 -5.6 -0.4Z',
};

const line = (a: Pt, b: Pt) => `M${a.x} ${a.y}L${b.x} ${b.y}`;
const poly = (...p: Pt[]) => `M${p.map((q) => `${q.x} ${q.y}`).join('L')}`;

interface SoldierProps {
  x: number;
  y: number;
  s?: number;
  helmet: Helmet;
  pose: Pose;
  gait?: 0 | 1 | 2 | 3;
  /** Шинель до колен (зимняя форма) */
  coat?: boolean;
  /** Смотрит влево */
  flip?: boolean;
}

export function Soldier({ x, y, s = 1, helmet, pose, gait = 0, coat, flip }: SoldierProps) {
  const [kneeF, footF, kneeB, footB] = GAITS[gait] as [Pt, Pt, Pt, Pt];
  const hip: Pt = { x: 0, y: gait === 3 ? -22 : -30 };
  const t = LEAN[pose];
  const f = { x: Math.cos(t), y: Math.sin(t) }; // вперёд, поперёк корпуса
  const u = { x: Math.sin(t), y: -Math.cos(t) }; // вверх вдоль корпуса
  const P = (b: Pt, a: number, c: number): Pt => ({
    x: b.x + a * f.x + c * u.x,
    y: b.y + a * f.y + c * u.y,
  });
  const at = (p: Pt): Pt => ({ x: hip.x + p.x, y: hip.y + p.y });
  const sh = P(hip, 0, 17);
  const head = P(sh, 0.6, 6);
  const elbow = (hand: Pt): Pt => ({ x: (sh.x + hand.x) / 2, y: (sh.y + hand.y) / 2 + 3 });

  let rear: Pt;
  let front: Pt;
  let extra: ReactNode = null;
  let gun: 'rifle' | 'smg' | 'slung' = 'rifle';
  switch (pose) {
    case 'charge':
      rear = P(sh, 0, -9);
      front = P(sh, 13, -7);
      break;
    case 'smg':
      rear = P(sh, 2, -8);
      front = P(sh, 10, -6);
      gun = 'smg';
      break;
    case 'binoculars':
      rear = P(head, 4, -1.5);
      front = P(head, 6, -0.5);
      gun = 'slung';
      extra = (
        <path
          d={poly(P(head, 4.5, -2.2), P(head, 9, -2.2), P(head, 9, 1.2), P(head, 4.5, 1.2))}
          strokeWidth={1.4}
        />
      );
      break;
    case 'radio': {
      rear = P(hip, 4, 2);
      front = P(head, 2.5, -1);
      gun = 'slung';
      const top = P(sh, -8, 4);
      extra = (
        <>
          <path d={poly(P(hip, -4, 8), P(hip, -11, 8), P(sh, -11, 1), P(sh, -4, 1))} />
          <path
            d={`M${top.x} ${top.y}Q${top.x - 3} ${top.y - 16} ${top.x - 1} ${top.y - 30}`}
            strokeWidth={0.6}
            fill="none"
          />
        </>
      );
      break;
    }
    case 'point':
      rear = P(hip, 4, 3);
      front = P(sh, 17, 4);
      gun = 'slung';
      break;
    default:
      rear = P(hip, 5, 4);
      front = P(sh, 10, 1);
  }

  const dir = { x: front.x - rear.x, y: front.y - rear.y };
  const len = Math.hypot(dir.x, dir.y) || 1;
  const d = { x: dir.x / len, y: dir.y / len };
  const along = (p: Pt, k: number): Pt => ({ x: p.x + d.x * k, y: p.y + d.y * k });

  return (
    <g
      transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* задняя нога и сапог */}
      <path d={poly(hip, at(kneeB), at(footB))} strokeWidth={5} fill="none" />
      <path d={line(at(footB), { x: at(footB).x - 3, y: at(footB).y })} strokeWidth={3.4} />
      {/* вещмешок за спиной */}
      {pose !== 'radio' && (
        <path d={poly(P(hip, -3, 7), P(hip, -8, 8), P(sh, -8, -1), P(sh, -3, -1))} />
      )}
      {/* корпус и штриховка гравюры */}
      <path d={line(hip, sh)} strokeWidth={9} />
      <path d={line(hip, sh)} strokeWidth={6} stroke="url(#db-hatch)" />
      {coat && (
        <path
          d={poly(P(hip, -5, 4), P(hip, 6, 4), at({ x: kneeF.x + 3, y: kneeF.y + 3 }), {
            x: hip.x + kneeB.x - 4,
            y: hip.y + kneeB.y + 3,
          })}
          strokeWidth={1}
        />
      )}
      {/* передняя нога */}
      <path d={poly(hip, at(kneeF), at(footF))} strokeWidth={5} fill="none" />
      <path d={line(at(footF), { x: at(footF).x + 3, y: at(footF).y })} strokeWidth={3.4} />
      {/* оружие */}
      {gun === 'rifle' && (
        <>
          <path d={line(along(rear, -10), along(front, 12))} strokeWidth={1.8} />
          <path d={line(along(front, 12), along(front, 19))} strokeWidth={0.7} />
          <path
            d={`M${along(rear, -6).x} ${along(rear, -6).y}Q${(rear.x + front.x) / 2 + 1} ${(rear.y + front.y) / 2 + 5} ${along(front, 6).x} ${along(front, 6).y}`}
            strokeWidth={0.5}
            fill="none"
          />
        </>
      )}
      {gun === 'smg' && (
        <>
          <path d={line(along(rear, -5), along(front, 9))} strokeWidth={2.2} />
          <circle cx={along(rear, 4).x} cy={along(rear, 4).y + 2.2} r={2.4} strokeWidth={0.8} />
        </>
      )}
      {gun === 'slung' && <path d={line(P(hip, -6, -1), P(sh, -7, 6))} strokeWidth={1.6} />}
      {extra}
      {/* руки */}
      <path d={poly(sh, elbow(rear), rear)} strokeWidth={3.4} fill="none" />
      <path d={poly(sh, elbow(front), front)} strokeWidth={3.4} fill="none" />
      {/* голова и каска */}
      <circle cx={head.x} cy={head.y} r={3.6} stroke="none" />
      <path
        d={HELMETS[helmet]}
        transform={`translate(${head.x} ${head.y - 1.2}) rotate(${(t * 180) / Math.PI})`}
        stroke="none"
      />
      {/* световой кант по спине — приём гравюры */}
      <path d={line(P(hip, -4.5, 2), P(sh, -4.5, 0))} data-edge="" strokeWidth={0.6} />
    </g>
  );
}
