import { useFrame } from '@react-three/fiber';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  MeshStandardMaterial,
  Path,
  Shape,
  ShapeGeometry,
  Vector2,
} from 'three';
import { bedAt, onGround, SEA, type Vec3, volgaZ } from './diorama';

/**
 * Модели диорамы «Пять решающих кампаний» (Этап 5.5): архитектурно-технические макеты
 * из примитивов three. Только символические сооружения и техника — без людей.
 * Повторяющиеся геометрии и все материалы — общий набор (kit), он освобождается явно;
 * уникальные геометрии объявлены в JSX — их освобождает R3F при размонтировании.
 */

// ── Формы (2D-контуры для ExtrudeGeometry / LatheGeometry) ─────────────────────────────

/** Двутавр: сечение балки противотанкового ежа. */
function iBeamShape(w: number, h: number, t: number) {
  const s = new Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2 + t);
  s.lineTo(t / 2, -h / 2 + t);
  s.lineTo(t / 2, h / 2 - t);
  s.lineTo(w / 2, h / 2 - t);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.lineTo(-w / 2, h / 2 - t);
  s.lineTo(-t / 2, h / 2 - t);
  s.lineTo(-t / 2, -h / 2 + t);
  s.lineTo(-w / 2, -h / 2 + t);
  s.closePath();
  return s;
}

/** Овал «стадион»: боковой профиль гусеничной ленты. */
function stadiumShape(length: number, height: number) {
  const r = height / 2;
  const s = new Shape();
  s.moveTo(-length / 2 + r, 0);
  s.lineTo(length / 2 - r, 0);
  s.absarc(length / 2 - r, r, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-length / 2 + r, height);
  s.absarc(-length / 2 + r, r, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return s;
}

/** Контур по точкам. */
function polygon(points: [number, number][]) {
  const s = new Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

const extrude = (shape: Shape, depth: number, bevel = 0) =>
  new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    curveSegments: 8,
  }).translate(0, 0, -depth / 2);

// ── Общий набор материалов и геометрий ─────────────────────────────────────────────────

const mat = (color: number, roughness = 0.85, metalness = 0, extra = {}) =>
  new MeshStandardMaterial({ color, roughness, metalness, ...extra });

function createKit() {
  const m = {
    brick: mat(0x8f4a39),
    trim: mat(0xdcd3c1, 0.7),
    roof: mat(0x47594a, 0.55, 0.2),
    clock: mat(0xece3cb, 0.5),
    gold: mat(0xc9964f, 0.35, 0.75),
    steel: mat(0x5b5953, 0.45, 0.6),
    fir: mat(0x34402f, 1),
    firSnow: mat(0xb9bdb0, 0.95),
    hull: mat(0x707578, 0.5, 0.35),
    deck: mat(0x91765a, 0.8),
    paint: mat(0xeee6d2, 0.6),
    asphalt: mat(0x3d3b36, 0.95),
    concrete: mat(0xa29d90, 0.95),
    mill: mat(0xa0705a, 0.9),
    slab: mat(0x8c877c, 0.9),
    dark: mat(0x141412, 1),
    tank: mat(0x5c6745, 0.7, 0.25),
    track: mat(0x2c2b28, 0.6, 0.45),
    earth: mat(0x7a6a4c, 1),
    balloon: mat(0xb3b1a6, 0.55),
    aircraft: mat(0x7f8574, 0.45, 0.35),
    foam: mat(0xb9bab2, 1, 0, { transparent: true, opacity: 0.16, depthWrite: false }),
  };
  const balloonProfile = [
    [0, 0],
    [0.05, 0.03],
    [0.08, 0.1],
    [0.08, 0.18],
    [0.055, 0.26],
    [0, 0.31],
  ].map(([x, y]) => new Vector2(x, y));
  const g = {
    iBeam: extrude(iBeamShape(0.06, 0.06, 0.014), 0.5),
    track: extrude(stadiumShape(0.42, 0.09), 0.065),
    // Корпус танка сбоку: наклонная лобовая деталь, плоская крыша, скошенная корма
    tankHull: extrude(
      polygon([
        [-0.21, 0],
        [0.17, 0],
        [0.24, 0.025],
        [0.11, 0.075],
        [-0.18, 0.075],
        [-0.21, 0.04],
      ]),
      0.25,
      0.004,
    ),
    turret: new CylinderGeometry(0.068, 0.085, 0.06, 14),
    barrel: new CylinderGeometry(0.009, 0.011, 0.3, 8).rotateZ(-Math.PI / 2),
    muzzle: new CylinderGeometry(0.014, 0.014, 0.03, 8).rotateZ(-Math.PI / 2),
    hatch: new CylinderGeometry(0.025, 0.025, 0.015, 10),
    tooth: new CylinderGeometry(0.022, 0.05, 0.08, 4),
    trunk: new CylinderGeometry(0.02, 0.028, 0.14, 6),
    fir1: new ConeGeometry(0.2, 0.32, 8),
    fir2: new ConeGeometry(0.15, 0.28, 8),
    fir3: new ConeGeometry(0.09, 0.24, 8),
    // Каземат Атлантического вала сбоку: козырёк над амбразурой, скат крыши к тылу
    bunker: extrude(
      polygon([
        [-0.22, 0],
        [0.17, 0],
        [0.17, 0.07],
        [0.25, 0.11],
        [0.25, 0.165],
        [-0.22, 0.2],
      ]),
      0.36,
      0.006,
    ),
    balloon: new LatheGeometry(balloonProfile, 16).rotateZ(Math.PI / 2),
    fin: new BoxGeometry(0.07, 0.004, 0.09),
    wake: new ShapeGeometry(
      polygon([
        [0, -0.05],
        [0, 0.05],
        [-0.7, 0.13],
        [-0.7, -0.13],
      ]),
    ).rotateX(-Math.PI / 2),
    fuselage: new CylinderGeometry(0.022, 0.012, 0.3, 10).rotateZ(Math.PI / 2),
    cowling: new CylinderGeometry(0.026, 0.024, 0.04, 12).rotateZ(Math.PI / 2),
    wing: new BoxGeometry(0.07, 0.007, 0.38),
    tailplane: new BoxGeometry(0.04, 0.005, 0.13),
    tailFin: new BoxGeometry(0.05, 0.06, 0.005),
  };
  return { m, g };
}

type Kit = ReturnType<typeof createKit>;
const KitContext = createContext<Kit | null>(null);

/** Провайдер набора: создаёт материалы и геометрии один раз, освобождает при размонтировании. */
export function KitProvider({ children }: { children: ReactNode }) {
  const kit = useMemo(() => createKit(), []);
  useEffect(
    () => () => {
      Object.values(kit.m).forEach((x) => x.dispose());
      Object.values(kit.g).forEach((x) => x.dispose());
    },
    [kit],
  );
  return <KitContext value={kit}>{children}</KitContext>;
}

function useKit() {
  const kit = useContext(KitContext);
  if (!kit) throw new Error('KitProvider не найден');
  return kit;
}

/** Тени: каждая деталь отбрасывает и принимает тень. */
const S = { castShadow: true, receiveShadow: true } as const;

// ── Общие детали ───────────────────────────────────────────────────────────────────────

/** Противотанковый «ёж»: три перекрещенных двутавра. */
function Hedgehog({ at, yaw = 0, scale = 1 }: { at: Vec3; yaw?: number; scale?: number }) {
  const { m, g } = useKit();
  return (
    <group position={at} rotation-y={yaw} scale={scale}>
      <group position-y={0.17} rotation={[0.62, 0, 0.62]}>
        <mesh {...S} geometry={g.iBeam} material={m.steel} />
        <mesh {...S} geometry={g.iBeam} material={m.steel} rotation-y={Math.PI / 2} />
        <mesh {...S} geometry={g.iBeam} material={m.steel} rotation-x={Math.PI / 2} />
      </group>
    </group>
  );
}

function Fir({ at, scale = 1 }: { at: Vec3; scale?: number }) {
  const { m, g } = useKit();
  return (
    <group position={at} scale={scale}>
      <mesh {...S} geometry={g.trunk} material={m.deck} position-y={0.07} />
      <mesh {...S} geometry={g.fir1} material={m.fir} position-y={0.26} />
      <mesh {...S} geometry={g.fir2} material={m.fir} position-y={0.44} />
      <mesh {...S} geometry={g.fir3} material={m.firSnow} position-y={0.6} />
    </group>
  );
}

/** Кильватерный след на воде. */
function Wake({ at, yaw, length = 1 }: { at: Vec3; yaw: number; length?: number }) {
  const { m, g } = useKit();
  return (
    <mesh
      geometry={g.wake}
      material={m.foam}
      position={[at[0], SEA + 0.006, at[2]]}
      rotation-y={yaw}
      scale={[length, 1, length]}
    />
  );
}

// ── Москва 1941–1942 ───────────────────────────────────────────────────────────────────

/** Стена с зубцами «ласточкин хвост»: контур фасада, выдавленный на толщину стены. */
function kremlinWallShape(length: number, height: number) {
  const merlon = 0.1;
  const gap = 0.06;
  const top = 0.12;
  const notch = 0.05;
  const s = new Shape();
  s.moveTo(-length / 2, 0);
  s.lineTo(length / 2, 0);
  s.lineTo(length / 2, height);
  for (let x = length / 2; x - merlon >= -length / 2; x -= merlon + gap) {
    s.lineTo(x, height + top);
    s.lineTo(x - merlon / 2, height + top - notch);
    s.lineTo(x - merlon, height + top);
    s.lineTo(x - merlon, height);
    s.lineTo(Math.max(-length / 2, x - merlon - gap), height);
  }
  s.lineTo(-length / 2, height);
  s.closePath();
  return s;
}

/** Многоярусная Спасская башня: четверик, ярусы с белокаменным декором, часы, шатёр. */
function SpasskayaTower({ at }: { at: Vec3 }) {
  const { m } = useKit();
  const face = 0.161;
  // r — поворот диска циферблата (ось цилиндра → нормаль грани), ring — поворот ободка (тор лежит в XY)
  const faces: { p: Vec3; r: Vec3; ring: Vec3 }[] = [
    { p: [0, 0, face], r: [Math.PI / 2, 0, 0], ring: [0, 0, 0] },
    { p: [0, 0, -face], r: [Math.PI / 2, 0, 0], ring: [0, 0, 0] },
    { p: [face, 0, 0], r: [0, 0, Math.PI / 2], ring: [0, Math.PI / 2, 0] },
    { p: [-face, 0, 0], r: [0, 0, Math.PI / 2], ring: [0, Math.PI / 2, 0] },
  ];
  return (
    <group position={at}>
      <mesh {...S} material={m.brick} position-y={0.4}>
        <boxGeometry args={[0.44, 0.8, 0.44]} />
      </mesh>
      {/* Проезд ворот */}
      <mesh material={m.dark} position={[0, 0.17, 0.221]}>
        <boxGeometry args={[0.13, 0.26, 0.01]} />
      </mesh>
      <mesh {...S} material={m.trim} position-y={0.82}>
        <boxGeometry args={[0.48, 0.04, 0.48]} />
      </mesh>
      <mesh {...S} material={m.brick} position-y={0.99}>
        <boxGeometry args={[0.36, 0.3, 0.36]} />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} {...S} material={m.trim} position={[sx * 0.2, 0.92, sz * 0.2]}>
            <coneGeometry args={[0.035, 0.16, 6]} />
          </mesh>
        )),
      )}
      <mesh {...S} material={m.trim} position-y={1.15}>
        <boxGeometry args={[0.38, 0.03, 0.38]} />
      </mesh>
      {/* Часовой ярус: циферблаты на четыре стороны */}
      <group position-y={1.31}>
        <mesh {...S} material={m.brick}>
          <boxGeometry args={[0.32, 0.3, 0.32]} />
        </mesh>
        {faces.map((f, i) => (
          <group key={i} position={f.p}>
            <mesh material={m.clock} rotation={f.r}>
              <cylinderGeometry args={[0.1, 0.1, 0.012, 24]} />
            </mesh>
            <mesh material={m.gold} rotation={f.ring}>
              <torusGeometry args={[0.1, 0.008, 6, 24]} />
            </mesh>
          </group>
        ))}
        <mesh material={m.dark} position={[0, 0.025, 0.169]}>
          <boxGeometry args={[0.008, 0.06, 0.004]} />
        </mesh>
        <mesh material={m.dark} position={[0.02, 0, 0.169]} rotation-z={-0.6}>
          <boxGeometry args={[0.006, 0.05, 0.004]} />
        </mesh>
      </group>
      <mesh {...S} material={m.trim} position-y={1.48}>
        <cylinderGeometry args={[0.2, 0.2, 0.04, 8]} />
      </mesh>
      <mesh {...S} material={m.brick} position-y={1.6}>
        <cylinderGeometry args={[0.15, 0.16, 0.2, 8]} />
      </mesh>
      <mesh {...S} material={m.trim} position-y={1.71}>
        <cylinderGeometry args={[0.17, 0.17, 0.03, 8]} />
      </mesh>
      <mesh {...S} material={m.roof} position-y={1.99}>
        <coneGeometry args={[0.17, 0.55, 8]} />
      </mesh>
      <mesh material={m.gold} position-y={2.32}>
        <cylinderGeometry args={[0.008, 0.012, 0.16, 6]} />
      </mesh>
    </group>
  );
}

function CornerTower({ at, height = 0.62 }: { at: Vec3; height?: number }) {
  const { m } = useKit();
  return (
    <group position={at}>
      <mesh {...S} material={m.brick} position-y={height / 2}>
        <boxGeometry args={[0.26, height, 0.26]} />
      </mesh>
      <mesh {...S} material={m.trim} position-y={height + 0.015}>
        <boxGeometry args={[0.3, 0.03, 0.3]} />
      </mesh>
      <mesh {...S} material={m.roof} position-y={height + 0.2}>
        <coneGeometry args={[0.2, 0.36, 4]} />
      </mesh>
    </group>
  );
}

const MOSCOW_FIRS: [number, number, number][] = [
  [-2.6, -1.3, 1.1],
  [-2.2, -1.8, 1.3],
  [-1.7, -2.3, 1.2],
  [-1.2, -1.6, 0.9],
  [-0.8, -2.4, 1.15],
  [-2.9, -2.2, 1],
  [1.6, -1.6, 1.2],
  [2.1, -2.2, 1.35],
  [2.6, -1.5, 1],
  [2.9, -2.4, 1.1],
  [1.2, -2.5, 0.95],
  [0.4, -2.2, 1.05],
  [-3.1, 0.4, 0.9],
  [3.1, 0.6, 1],
];

export function MoscowModel() {
  const { m } = useKit();
  const i = 0;
  const wall = onGround(i, 0, -0.3, -0.06);
  return (
    <group>
      <mesh {...S} material={m.brick} position={wall}>
        <extrudeGeometry
          args={[kremlinWallShape(3.2, 0.42), { depth: 0.14, bevelEnabled: false }]}
        />
      </mesh>
      <CornerTower at={onGround(i, -1.66, -0.23, -0.06)} />
      <CornerTower at={onGround(i, 1.66, -0.23, -0.06)} height={0.55} />
      <SpasskayaTower at={onGround(i, 0.25, -0.23, -0.06)} />
      {(
        [
          [-1, 0.9, 0.3],
          [-0.35, 1.25, 1.1],
          [0.45, 1.0, 2],
          [1.1, 1.35, 0.7],
        ] as const
      ).map(([x, z, yaw]) => (
        <Hedgehog key={x} at={onGround(i, x, z)} yaw={yaw} scale={1.1} />
      ))}
      {MOSCOW_FIRS.map(([x, z, s]) => (
        <Fir key={`${x}${z}`} at={onGround(i, x, z, -0.02)} scale={s} />
      ))}
    </group>
  );
}

// ── Мидуэй 1942 ────────────────────────────────────────────────────────────────────────

/** Авианосец: корпус по контуру ватерлинии, полётная палуба с разметкой, остров-надстройка. */
function Carrier({ at, yaw }: { at: Vec3; yaw: number }) {
  const { m } = useKit();
  const hullShape = polygon([
    [-0.75, -0.09],
    [0.4, -0.1],
    [0.62, -0.06],
    [0.78, 0],
    [0.62, 0.06],
    [0.4, 0.1],
    [-0.75, 0.09],
  ]);
  return (
    <group position={[at[0], SEA, at[2]]} rotation-y={yaw}>
      <mesh {...S} material={m.hull} rotation-x={-Math.PI / 2} position-y={-0.04}>
        <extrudeGeometry args={[hullShape, { depth: 0.14, bevelEnabled: false }]} />
      </mesh>
      <mesh {...S} material={m.deck} position={[0, 0.115, 0]}>
        <boxGeometry args={[1.56, 0.02, 0.27]} />
      </mesh>
      {/* Разметка: осевая и поперечные полосы, площадки самолётоподъёмников */}
      <mesh material={m.paint} position={[0, 0.126, 0]}>
        <boxGeometry args={[1.4, 0.002, 0.008]} />
      </mesh>
      {[-0.6, -0.2, 0.3, 0.65].map((x) => (
        <mesh key={x} material={m.paint} position={[x, 0.126, 0]}>
          <boxGeometry args={[0.008, 0.002, 0.25]} />
        </mesh>
      ))}
      {[-0.35, 0.15].map((x) => (
        <mesh key={x} material={m.asphalt} position={[x, 0.126, 0]}>
          <boxGeometry args={[0.1, 0.002, 0.1]} />
        </mesh>
      ))}
      {/* Остров: надстройка, дымовая труба, мачта */}
      <group position={[0.12, 0.125, -0.115]}>
        <mesh {...S} material={m.hull} position-y={0.07}>
          <boxGeometry args={[0.18, 0.14, 0.05]} />
        </mesh>
        <mesh {...S} material={m.hull} position={[0.02, 0.17, 0]}>
          <boxGeometry args={[0.1, 0.06, 0.045]} />
        </mesh>
        <mesh {...S} material={m.asphalt} position={[-0.06, 0.18, 0]}>
          <cylinderGeometry args={[0.025, 0.028, 0.1, 10]} />
        </mesh>
        <mesh material={m.steel} position={[0.04, 0.29, 0]}>
          <cylinderGeometry args={[0.004, 0.006, 0.18, 6]} />
        </mesh>
      </group>
      <Wake at={[-0.75, 0, 0]} yaw={0} length={1.2} />
    </group>
  );
}

/** Палубный самолёт: фюзеляж, капот, крылья, хвостовое оперение. */
function Aircraft({ at, yaw }: { at: Vec3; yaw: number }) {
  const { m, g } = useKit();
  return (
    <group position={at} rotation-y={yaw}>
      <mesh {...S} geometry={g.fuselage} material={m.aircraft} />
      <mesh {...S} geometry={g.cowling} material={m.asphalt} position-x={0.16} />
      <mesh {...S} geometry={g.wing} material={m.aircraft} position={[0.04, -0.01, 0]} />
      <mesh {...S} geometry={g.tailplane} material={m.aircraft} position-x={-0.13} />
      <mesh {...S} geometry={g.tailFin} material={m.aircraft} position={[-0.13, 0.03, 0]} />
    </group>
  );
}

export function MidwayModel() {
  const { m } = useKit();
  const i = 1;
  const strip = onGround(i, 0.45, -0.6, 0.006);
  return (
    <group>
      {/* Взлётная полоса острова: покрытие, осевые штрихи, торцевые полосы */}
      <group position={strip} rotation-y={0.08}>
        <mesh receiveShadow material={m.asphalt}>
          <boxGeometry args={[1.25, 0.012, 0.13]} />
        </mesh>
        {Array.from({ length: 9 }, (_, k) => -0.5 + k * 0.125).map((x) => (
          <mesh key={x} material={m.paint} position={[x, 0.007, 0]}>
            <boxGeometry args={[0.06, 0.002, 0.01]} />
          </mesh>
        ))}
        {[-0.6, 0.6].map((x) => (
          <mesh key={x} material={m.paint} position={[x, 0.007, 0]}>
            <boxGeometry args={[0.015, 0.002, 0.11]} />
          </mesh>
        ))}
      </group>
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} {...S} material={m.concrete} position={onGround(i, 0.3 + x, -0.42, 0.04)}>
          <boxGeometry args={[0.14, 0.08, 0.09]} />
        </mesh>
      ))}
      <Carrier at={onGround(i, -1.35, 0.75)} yaw={0.35} />
      <Carrier at={onGround(i, 1.1, 1.15)} yaw={-0.25} />
      {(
        [
          [0, 0],
          [-0.22, -0.18],
          [-0.22, 0.18],
        ] as const
      ).map(([x, z]) => (
        <Aircraft key={`${x}${z}`} at={[-0.4 + x, 1.25, 0.2 + z]} yaw={0.5} />
      ))}
    </group>
  );
}

// ── Сталинград 1942–1943 ───────────────────────────────────────────────────────────────

/**
 * Фасад разрушенного здания: контур с обрушенным верхом (top — ломаная от правого края
 * к левому) и ряды оконных проёмов; проёмы выше линии обрушения не режутся.
 */
function facadeShape(width: number, top: [number, number][], rows: number, cols: number) {
  const s = new Shape();
  s.moveTo(0, 0);
  s.lineTo(width, 0);
  top.forEach(([x, y]) => s.lineTo(x, y));
  s.lineTo(0, 0);
  const minTop = (x0: number, x1: number) => {
    let h = Infinity;
    top.forEach(([x, y], k) => {
      const prev = top[k - 1];
      if (
        (x >= x0 && x <= x1) ||
        (prev && Math.min(prev[0], x) <= x1 && Math.max(prev[0], x) >= x0)
      )
        h = Math.min(h, y);
    });
    return h;
  };
  const w = 0.075;
  const h = 0.12;
  const floor = 0.3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = ((c + 0.5) * width) / cols - w / 2;
      const y = r * floor + 0.1;
      if (y + h + 0.04 > minTop(x, x + w)) continue;
      const hole = new Path();
      hole.moveTo(x, y);
      hole.lineTo(x + w, y);
      hole.lineTo(x + w, y + h);
      hole.lineTo(x, y + h);
      hole.closePath();
      s.holes.push(hole);
    }
  }
  return s;
}

const WALL = 0.05;
// Условный знак — бордовый акцент палитры (--c-red-600)
const TACTICAL = 0x8c1c1c;

/** Многоэтажный разрушенный корпус (по образу мельницы Гергардта): фасады, перекрытия, обломки. */
function RuinedBuilding({ at, yaw = 0 }: { at: Vec3; yaw?: number }) {
  const { m } = useKit();
  const W = 1.2;
  const D = 0.7;
  const opts = { depth: WALL, bevelEnabled: false };
  const front = facadeShape(
    W,
    [
      [W, 0.5],
      [1.08, 0.58],
      [0.98, 0.52],
      [0.9, 0.78],
      [0.78, 0.92],
      [0, 0.92],
    ],
    3,
    8,
  );
  const back = facadeShape(
    W,
    [
      [W, 0.7],
      [1.0, 0.92],
      [0, 0.92],
    ],
    3,
    8,
  );
  // Торец с обрушенным фронтоном
  const gable = facadeShape(
    D,
    [
      [D, 0.92],
      [0.48, 1.12],
      [0.42, 1.04],
      [0.36, 1.1],
      [0.3, 0.98],
      [0.18, 1.0],
      [0, 0.92],
    ],
    3,
    4,
  );
  const gableBroken = facadeShape(
    D,
    [
      [D, 0.45],
      [0.55, 0.62],
      [0.4, 0.55],
      [0.22, 0.85],
      [0, 0.92],
    ],
    3,
    4,
  );
  return (
    <group position={at} rotation-y={yaw}>
      <mesh {...S} material={m.mill} position={[-W / 2, 0, D / 2]}>
        <extrudeGeometry args={[front, opts]} />
      </mesh>
      <mesh {...S} material={m.mill} position={[-W / 2, 0, -D / 2 + WALL]}>
        <extrudeGeometry args={[back, opts]} />
      </mesh>
      <mesh {...S} material={m.mill} position={[-W / 2, 0, -D / 2]} rotation-y={-Math.PI / 2}>
        <extrudeGeometry args={[gable, opts]} />
      </mesh>
      <mesh {...S} material={m.mill} position={[W / 2 - WALL, 0, -D / 2]} rotation-y={-Math.PI / 2}>
        <extrudeGeometry args={[gableBroken, opts]} />
      </mesh>
      {/* Перекрытия: нижнее целое, верхнее обрушено краем */}
      <mesh {...S} material={m.slab} position={[0, 0.3, 0]}>
        <boxGeometry args={[W - 0.1, 0.03, D - 0.1]} />
      </mesh>
      <mesh {...S} material={m.slab} position={[-0.2, 0.6, 0]}>
        <boxGeometry args={[0.7, 0.03, D - 0.1]} />
      </mesh>
      <mesh {...S} material={m.slab} position={[0.32, 0.47, 0]} rotation-z={-0.45}>
        <boxGeometry args={[0.36, 0.03, D - 0.14]} />
      </mesh>
      {/* Обломки у обрушенного угла */}
      {(
        [
          [0.7, 0.25, 0.3],
          [0.78, -0.05, 1.1],
          [0.62, 0.42, 2.2],
          [0.9, 0.15, 0.7],
        ] as const
      ).map(([x, z, r]) => (
        <mesh key={x + z} {...S} material={m.slab} position={[x, 0.03, z]} rotation={[r, r * 2, 0]}>
          <boxGeometry args={[0.12, 0.05, 0.08]} />
        </mesh>
      ))}
    </group>
  );
}

/** Портальный кран на набережной. */
function PortalCrane({ at, yaw }: { at: Vec3; yaw: number }) {
  const { m } = useKit();
  return (
    <group position={at} rotation-y={yaw}>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} {...S} material={m.steel} position={[sx * 0.1, 0.17, sz * 0.1]}>
            <boxGeometry args={[0.022, 0.34, 0.022]} />
          </mesh>
        )),
      )}
      <mesh {...S} material={m.steel} position-y={0.36}>
        <boxGeometry args={[0.26, 0.04, 0.26]} />
      </mesh>
      <mesh {...S} material={m.steel} position-y={0.52}>
        <boxGeometry args={[0.06, 0.28, 0.06]} />
      </mesh>
      <mesh {...S} material={m.concrete} position={[-0.02, 0.68, 0]}>
        <boxGeometry args={[0.13, 0.09, 0.09]} />
      </mesh>
      {/* Стрела к реке и противовес */}
      <mesh {...S} material={m.steel} position={[0.33, 0.8, 0]} rotation-z={0.42}>
        <boxGeometry args={[0.72, 0.022, 0.022]} />
      </mesh>
      <mesh {...S} material={m.steel} position={[-0.16, 0.7, 0]}>
        <boxGeometry args={[0.2, 0.02, 0.05]} />
      </mesh>
      <mesh {...S} material={m.asphalt} position={[-0.24, 0.66, 0]}>
        <boxGeometry args={[0.06, 0.07, 0.07]} />
      </mesh>
      <mesh material={m.steel} position={[0.65, 0.73, 0]}>
        <cylinderGeometry args={[0.003, 0.003, 0.3, 4]} />
      </mesh>
    </group>
  );
}

/** Тактическая стрела охвата: дуга сужающейся ширины с наконечником (условный знак). */
function pincerShape(from: [number, number], via: [number, number], to: [number, number]) {
  const n = 24;
  const pt = (t: number): [number, number] => [
    (1 - t) ** 2 * from[0] + 2 * (1 - t) * t * via[0] + t * t * to[0],
    (1 - t) ** 2 * from[1] + 2 * (1 - t) * t * via[1] + t * t * to[1],
  ];
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let k = 0; k <= n; k++) {
    const t = (k / n) * 0.86;
    const [x, y] = pt(t);
    const [x2, y2] = pt(Math.min(1, t + 0.01));
    const len = Math.hypot(x2 - x, y2 - y) || 1;
    const nx = -(y2 - y) / len;
    const ny = (x2 - x) / len;
    const w = 0.09 - 0.04 * t;
    left.push([x + nx * w, y + ny * w]);
    right.push([x - nx * w, y - ny * w]);
  }
  const [bx, by] = pt(0.86);
  const [tx, ty] = to;
  const len = Math.hypot(tx - bx, ty - by);
  const nx = -(ty - by) / len;
  const ny = (tx - bx) / len;
  const head: [number, number][] = [
    [bx + nx * 0.13, by + ny * 0.13],
    [tx, ty],
    [bx - nx * 0.13, by - ny * 0.13],
  ];
  return polygon([...left, ...head, ...right.reverse()]);
}

/** glow — подсветка узла 0…1 (активная кампания): условный знак светится ярче. */
export function StalingradModel({ glow }: { glow: RefObject<number> }) {
  const left = useRef<MeshStandardMaterial>(null);
  const right = useRef<MeshStandardMaterial>(null);
  useFrame(() => {
    const k = 0.15 + glow.current * 0.45;
    if (left.current) left.current.emissiveIntensity = k;
    if (right.current) right.current.emissiveIntensity = k;
  });
  const i = 2;
  // Плоскость y = −dz: после поворота −90° по X ось y контура смотрит в −z
  const flip = (p: [number, number]): [number, number] => [p[0], -p[1]];
  const opts = { depth: 0.025, bevelEnabled: false };
  return (
    <group>
      <RuinedBuilding at={onGround(i, -0.15, 0.05, -0.03)} />
      <RuinedBuilding at={onGround(i, 1.15, 0.35, -0.03)} yaw={-0.5} />
      <PortalCrane at={onGround(i, -1.3, volgaZ(-1.3) + 0.62)} yaw={Math.PI / 2 + 0.2} />
      <PortalCrane at={onGround(i, 0.9, volgaZ(0.9) + 0.62)} yaw={Math.PI / 2 - 0.15} />
      {/* Две встречные стрелы охвата — условный знак над макетом */}
      <group position-y={0.42}>
        <mesh rotation-x={-Math.PI / 2}>
          <meshStandardMaterial ref={left} color={TACTICAL} emissive={TACTICAL} roughness={0.7} />
          <extrudeGeometry
            args={[pincerShape(flip([2.4, -0.7]), flip([2.1, 1.3]), flip([0.18, 1.45])), opts]}
          />
        </mesh>
        <mesh rotation-x={-Math.PI / 2}>
          <meshStandardMaterial ref={right} color={TACTICAL} emissive={TACTICAL} roughness={0.6} />
          <extrudeGeometry
            args={[pincerShape(flip([-2.4, -0.7]), flip([-2.1, 1.3]), flip([-0.18, 1.45])), opts]}
          />
        </mesh>
      </group>
    </group>
  );
}

// ── Курск 1943 ─────────────────────────────────────────────────────────────────────────

/** Танк: гусеничные ленты, корпус с наклонной лобовой деталью, башня с длинноствольной пушкой. */
function Tank({ at, yaw }: { at: Vec3; yaw: number }) {
  const { m, g } = useKit();
  return (
    <group position={at} rotation-y={yaw}>
      <mesh {...S} geometry={g.track} material={m.track} position-z={0.1} />
      <mesh {...S} geometry={g.track} material={m.track} position-z={-0.1} />
      <mesh {...S} geometry={g.tankHull} material={m.tank} position-y={0.075} />
      <mesh {...S} geometry={g.turret} material={m.tank} position={[-0.02, 0.18, 0]} />
      <mesh {...S} geometry={g.hatch} material={m.tank} position={[-0.05, 0.215, 0.025]} />
      <mesh {...S} material={m.tank} position={[0.075, 0.18, 0]}>
        <boxGeometry args={[0.04, 0.045, 0.06]} />
      </mesh>
      <mesh {...S} geometry={g.barrel} material={m.tank} position={[0.24, 0.183, 0]} />
      <mesh {...S} geometry={g.muzzle} material={m.tank} position={[0.39, 0.183, 0]} />
    </group>
  );
}

export function KurskModel() {
  const { m, g } = useKit();
  const i = 3;
  // Линия траншей зигзагом: ров и бруствер по каждому колену
  const zig: [number, number][] = Array.from({ length: 11 }, (_, k) => [
    -2 + k * 0.4,
    k % 2 ? 0.95 : 0.75,
  ]);
  const segments = zig.slice(1).map((b, k) => {
    const a = zig[k] as [number, number];
    const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return {
      mid,
      len: Math.hypot(b[0] - a[0], b[1] - a[1]),
      yaw: -Math.atan2(b[1] - a[1], b[0] - a[0]),
    };
  });
  const teeth: [number, number][] = [];
  for (let k = 0; k < 15; k++) teeth.push([-1.55 + k * 0.22, 1.35], [-1.44 + k * 0.22, 1.5]);
  const tanks: [number, number][] = [
    [0, -0.45],
    [-0.5, -0.8],
    [0.5, -0.8],
    [-1, -1.15],
    [1, -1.15],
  ];
  return (
    <group>
      {segments.map(({ mid, len, yaw }) => (
        <group key={mid[0]} position={onGround(i, mid[0], mid[1])} rotation-y={yaw}>
          <mesh receiveShadow material={m.dark} position-y={0.004}>
            <boxGeometry args={[len + 0.04, 0.012, 0.07]} />
          </mesh>
          <mesh {...S} material={m.earth} position={[0, 0.02, 0.07]}>
            <boxGeometry args={[len + 0.06, 0.04, 0.06]} />
          </mesh>
        </group>
      ))}
      {teeth.map(([x, z]) => (
        <mesh
          key={`${x}${z}`}
          {...S}
          geometry={g.tooth}
          material={m.concrete}
          position={onGround(i, x, z, 0.035)}
          rotation-y={Math.PI / 4}
        />
      ))}
      {tanks.map(([x, z], k) => (
        <Tank key={k} at={onGround(i, x, z)} yaw={-Math.PI / 2 + (k % 2 ? 0.08 : -0.06)} />
      ))}
    </group>
  );
}

// ── Нормандия 1944 ─────────────────────────────────────────────────────────────────────

/** Каземат Атлантического вала с амбразурой (лицом к морю). */
function Bunker({ at }: { at: Vec3 }) {
  const { m, g } = useKit();
  return (
    <group position={at} rotation-y={-Math.PI / 2}>
      <mesh {...S} geometry={g.bunker} material={m.concrete} />
      <mesh material={m.dark} position={[0.176, 0.105, 0]}>
        <boxGeometry args={[0.02, 0.035, 0.2]} />
      </mesh>
    </group>
  );
}

/** Десантный катер LCVP: корпус, борта, рубка рулевого, откидная аппарель. */
function Lcvp({ at, yaw }: { at: Vec3; yaw: number }) {
  const { m } = useKit();
  return (
    <group position={[at[0], SEA, at[2]]} rotation-y={yaw}>
      <mesh {...S} material={m.hull} position-y={0.015}>
        <boxGeometry args={[0.36, 0.06, 0.14]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} {...S} material={m.hull} position={[0, 0.07, s * 0.064]}>
          <boxGeometry args={[0.36, 0.05, 0.012]} />
        </mesh>
      ))}
      <mesh {...S} material={m.hull} position={[0.185, 0.055, 0]} rotation-z={-0.18}>
        <boxGeometry args={[0.014, 0.1, 0.14]} />
      </mesh>
      <mesh {...S} material={m.hull} position={[-0.15, 0.1, 0]}>
        <boxGeometry args={[0.06, 0.05, 0.12]} />
      </mesh>
      <mesh material={m.dark} position={[0, 0.052, 0]}>
        <boxGeometry args={[0.3, 0.004, 0.115]} />
      </mesh>
      <Wake at={[-0.18, 0, 0]} yaw={0} length={0.45} />
    </group>
  );
}

/** Аэростат заграждения с оперением и тросом до воды. */
function Balloon({ at, yaw }: { at: Vec3; yaw: number }) {
  const { m, g } = useKit();
  const h = at[1] - SEA;
  return (
    <group position={at}>
      <group rotation-y={yaw}>
        <mesh {...S} geometry={g.balloon} material={m.balloon} position-x={0.15} />
        <mesh {...S} geometry={g.fin} material={m.balloon} position={[-0.13, 0.055, 0]} />
        <mesh
          {...S}
          geometry={g.fin}
          material={m.balloon}
          position={[-0.13, -0.05, 0.045]}
          rotation-x={-1}
        />
        <mesh
          {...S}
          geometry={g.fin}
          material={m.balloon}
          position={[-0.13, -0.05, -0.045]}
          rotation-x={1}
        />
      </group>
      <mesh material={m.steel} position-y={-h / 2}>
        <cylinderGeometry args={[0.0025, 0.0025, h, 4]} />
      </mesh>
    </group>
  );
}

export function NormandyModel() {
  const i = 4;
  return (
    <group>
      <Bunker at={onGround(i, -0.65, -0.62, -0.03)} />
      <Bunker at={onGround(i, 0.75, -0.68, -0.03)} />
      {(
        [
          [-1.1, 0.6, 0.2],
          [-0.6, 0.78, 1.2],
          [-0.1, 0.62, 0.7],
          [0.4, 0.82, 2.1],
          [0.9, 0.66, 1.6],
          [1.3, 0.85, 0.4],
        ] as const
      ).map(([x, z, yaw]) => (
        <Hedgehog key={x} at={bedAt(i, x, z)} yaw={yaw} scale={0.9} />
      ))}
      {(
        [
          [-0.8, 1.45],
          [0.05, 1.3],
          [0.85, 1.55],
        ] as const
      ).map(([x, z]) => (
        <Lcvp key={x} at={onGround(i, x, z)} yaw={Math.PI / 2 + x * 0.1} />
      ))}
      {(
        [
          [-1.2, 1.5, 1.1],
          [0.35, 1.7, 1.6],
          [1.5, 1.45, 1.0],
        ] as const
      ).map(([x, y, z]) => (
        <Balloon key={x} at={[x, y, z]} yaw={0.4 + x * 0.2} />
      ))}
    </group>
  );
}
