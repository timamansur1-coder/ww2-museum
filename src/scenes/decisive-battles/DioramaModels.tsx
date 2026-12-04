import { useFrame } from '@react-three/fiber';
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  IcosahedronGeometry,
  type InstancedMesh,
  LatheGeometry,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  type MeshPhysicalMaterial,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  NoColorSpace,
  Object3D,
  Path,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  type Texture,
  Vector2,
  Vector3,
} from 'three';
import {
  ATOLL,
  BLUFF,
  KURSK_TRENCHES,
  kurskGround,
  midwayGround,
  MOSCOW_TREES,
  moscowGround,
  normandyGround,
  shoreZ,
  stalingradGround,
  type Vec3,
  volgaZ,
  WATER_Y,
} from './diorama';

/**
 * Диорамы «Пяти решающих кампаний» (Этап 5.5): архитектурно-музейные макеты из примитивов
 * three — графит, патинированная бронза, слоновая кость, приглушённые природные тона
 * рельефа и глубокая синяя вода; бордо только у тактических знаков. Каждая кампания —
 * отдельная сцена в своём масштабе. Без людей и знаков различия.
 * Общие материалы, текстуры и геометрии (kit) освобождаются явно; уникальные геометрии,
 * объявленные в JSX, освобождает R3F при размонтировании.
 */

// ── Процедурные текстуры (offscreen canvas) ──────────────────────────────────────────────

// Детерминированный шум вместо Math.random: рендер чистый, картинка стабильна
export const rand = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Фрактальный шум size×size (0…1), бесшовный: сетки октав замкнуты по краям. */
function fbm(size: number, octaves = 5) {
  const out = new Float32Array(size * size);
  let amp = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = 4 << o;
    const grid = (i: number, j: number) => rand(((i % cells) + (j % cells) * 131) * 7 + o * 9973);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells;
        const gy = (y / size) * cells;
        const i = Math.floor(gx);
        const j = Math.floor(gy);
        const fx = gx - i;
        const fy = gy - j;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const a = grid(i, j) + (grid(i + 1, j) - grid(i, j)) * sx;
        const b = grid(i, j + 1) + (grid(i + 1, j + 1) - grid(i, j + 1)) * sx;
        out[y * size + x] = (out[y * size + x] ?? 0) + (a + (b - a) * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  return out.map((v) => v / total);
}

function canvasTexture(size: number, paint: (img: ImageData) => void, repeat: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    paint(img);
    ctx.putImageData(img, 0, 0);
  }
  const t = new CanvasTexture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = NoColorSpace; // карты данных, не цвет
  t.repeat.set(repeat, repeat);
  return t;
}

function grey(img: ImageData, value: (k: number) => number) {
  for (let k = 0; k < img.width * img.height; k++) {
    const v = Math.round(value(k) * 255);
    img.data.set([v, v, v, 255], k * 4);
  }
}

function createTextures() {
  const size = 256;
  const noise = fbm(size);
  // Кирпичная кладка: швы — впадины рельефа, в теле кирпича — мелкий шум
  const brick = (k: number) => {
    const x = k % size;
    const y = Math.floor(k / size);
    const row = Math.floor(y / 16);
    const bx = (x + (row % 2) * 16) % 32;
    const seam = y % 16 < 2 || bx < 2;
    return seam ? 0.15 : 0.7 + (noise[k] ?? 0) * 0.3;
  };
  // Волны: нормали из производных шума
  const ripple = fbm(size, 4);
  const normal = (img: ImageData) => {
    for (let k = 0; k < size * size; k++) {
      const x = k % size;
      const y = Math.floor(k / size);
      const h = (dx: number, dy: number) =>
        ripple[((y + dy + size) % size) * size + ((x + dx + size) % size)] ?? 0;
      const nx = (h(-1, 0) - h(1, 0)) * 6;
      const ny = (h(0, -1) - h(0, 1)) * 6;
      const l = Math.hypot(nx, ny, 1);
      img.data.set(
        [((nx / l) * 0.5 + 0.5) * 255, ((ny / l) * 0.5 + 0.5) * 255, (0.5 / l + 0.5) * 255, 255],
        k * 4,
      );
    }
  };
  return {
    grain: canvasTexture(size, (img) => grey(img, (k) => noise[k] ?? 0), 3),
    relief: canvasTexture(size, (img) => grey(img, (k) => noise[k] ?? 0), 9),
    // Шероховатость сжата к 0,82…1: матовая фактура без белёсого блика
    rough: canvasTexture(size, (img) => grey(img, (k) => 0.82 + 0.18 * (noise[k] ?? 0)), 9),
    brick: canvasTexture(size, (img) => grey(img, brick), 3),
    water: canvasTexture(size, normal, 10),
  };
}

// ── Общий набор: материалы и геометрии ───────────────────────────────────────────────────

// Палитра экспозиции: графит, бронза, слоновая кость, бордо; вода — глубокий синий
export const PALETTE = {
  black: '#0a0a09',
  graphite: '#2a2824',
  graphiteDeep: '#181715',
  bronze: '#c8b896',
  ivory: '#efe8d8',
  tactical: '#7a2323',
  amber: '#e0a453',
  sea: '#12304d',
  lagoon: '#2c6470',
};

function createKit() {
  const t = createTextures();
  const matte = (color: string, extra: MeshStandardMaterialParameters = {}) =>
    new MeshStandardMaterial({
      color,
      roughness: 1,
      roughnessMap: t.rough,
      bumpMap: t.grain,
      bumpScale: 1.2,
      ...extra,
    });
  const metal = (color: string, extra: MeshStandardMaterialParameters = {}) =>
    new MeshStandardMaterial({
      color,
      metalness: 0.55,
      roughness: 0.38,
      bumpMap: t.grain,
      bumpScale: 0.4,
      ...extra,
    });
  const m = {
    // Рельеф: цвета вершин (снег, песок, скала, степь, пена) на белой основе
    ground: matte('#ffffff', { vertexColors: true, bumpMap: t.relief, bumpScale: 1.4 }),
    land: matte('#57524a', { bumpMap: t.relief, bumpScale: 1 }),
    earth: matte('#4a4434', { bumpMap: t.relief, bumpScale: 1.4 }),
    stone: matte(PALETTE.graphite, { bumpMap: t.brick, bumpScale: 0.8 }),
    concrete: matte('#4a463e', { bumpScale: 2 }),
    deep: matte(PALETTE.graphiteDeep),
    hole: new MeshStandardMaterial({ color: PALETTE.black, roughness: 1 }),
    fir: matte('#2b302a'),
    snowcap: matte('#9b968b'),
    crown: matte('#3c4031'),
    net: matte('#46463a', { transparent: true, opacity: 0.88 }),
    bronze: metal(PALETTE.bronze),
    patina: metal('#8f8166', { roughness: 0.48 }),
    gold: metal('#d6b46a', { metalness: 0.85, roughness: 0.25 }),
    ivory: metal(PALETTE.ivory, { metalness: 0.15, roughness: 0.5 }),
    tactical: new MeshStandardMaterial({
      color: PALETTE.tactical,
      emissive: PALETTE.tactical,
      emissiveIntensity: 0.7,
      metalness: 0.3,
      roughness: 0.45,
    }),
    foam: new MeshBasicMaterial({
      color: PALETTE.ivory,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
    lagoon: new MeshStandardMaterial({
      color: PALETTE.lagoon,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
    haze: new MeshStandardMaterial({
      color: PALETTE.ivory,
      roughness: 0.6,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
    trail: new MeshBasicMaterial({
      color: PALETTE.amber,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  };
  // Профиль аэростата: округлый тупой нос (s = 0), толстый корпус, вытянутое сужение к хвосту
  const balloonProfile = Array.from({ length: 25 }, (_, k) => {
    const s = k / 24;
    const u = s < 0.35 ? (s - 0.35) / 0.35 : (s - 0.35) / 0.65;
    return new Vector2(
      0.085 * Math.sqrt(Math.max(0, 1 - u * u)) * (s < 0.35 ? 1 : 1 - 0.55 * u) + 0.004,
      s * 0.31,
    );
  });
  const g = {
    box: new BoxGeometry(1, 1, 1),
    rivet: new SphereGeometry(0.5, 6, 4),
    iBeam: extrude(iBeamShape(0.06, 0.06, 0.014), 0.5),
    track: extrude(stadiumShape(0.42, 0.09), 0.065),
    wheel: new CylinderGeometry(0.03, 0.03, 0.07, 12).rotateX(Math.PI / 2),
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
    cupola: new CylinderGeometry(0.022, 0.024, 0.03, 10),
    barrel: new CylinderGeometry(0.007, 0.009, 0.32, 8).rotateZ(-Math.PI / 2),
    brake: new BoxGeometry(0.03, 0.02, 0.026),
    hatch: new CylinderGeometry(0.025, 0.025, 0.015, 10),
    // Каземат сбоку: козырёк над амбразурой, скат крыши к тылу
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
    balloon: new LatheGeometry(balloonProfile, 20).rotateZ(Math.PI / 2),
    fin: new BoxGeometry(0.06, 0.004, 0.05),
    wake: new ShapeGeometry(
      polygon([
        [0, -0.05],
        [0, 0.05],
        [-0.7, 0.16],
        [-0.7, -0.16],
      ]),
    ).rotateX(-Math.PI / 2),
    fuselage: new CylinderGeometry(0.022, 0.012, 0.3, 10).rotateZ(Math.PI / 2),
    spinner: new ConeGeometry(0.012, 0.03, 8).rotateZ(-Math.PI / 2),
    wing: new BoxGeometry(0.07, 0.007, 0.38),
    tailplane: new BoxGeometry(0.04, 0.005, 0.13),
    tailFin: new BoxGeometry(0.05, 0.05, 0.005),
    blade: new BoxGeometry(0.004, 0.1, 0.012),
    fir: new ConeGeometry(0.5, 1, 7),
    crown: new IcosahedronGeometry(0.5, 1),
    mine: new CylinderGeometry(0.5, 0.5, 0.35, 10),
  };
  return { m, g, t };
}

type Kit = ReturnType<typeof createKit>;
const KitContext = createContext<Kit | null>(null);

/** Провайдер набора: создаёт материалы, текстуры и геометрии один раз, освобождает при размонтировании. */
export function KitProvider({ children }: { children: ReactNode }) {
  const kit = useMemo(() => createKit(), []);
  useEffect(
    () => () => {
      Object.values(kit.m).forEach((x: Material) => x.dispose());
      Object.values(kit.g).forEach((x: BufferGeometry) => x.dispose());
      Object.values(kit.t).forEach((x: Texture) => x.dispose());
    },
    [kit],
  );
  return <KitContext value={kit}>{children}</KitContext>;
}

export function useKit() {
  const kit = useContext(KitContext);
  if (!kit) throw new Error('KitProvider не найден');
  return kit;
}

// ── Формы ───────────────────────────────────────────────────────────────────────────────

type Pt = [number, number];

function polygon(points: Pt[]) {
  const s = new Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function rectPath(x: number, y: number, w: number, h: number) {
  const p = new Path();
  p.moveTo(x, y);
  p.lineTo(x + w, y);
  p.lineTo(x + w, y + h);
  p.lineTo(x, y + h);
  p.closePath();
  return p;
}

/** Арочный проём: прямоугольник с полукруглым верхом. */
function archPath(x: number, y: number, w: number, h: number) {
  const p = new Path();
  p.moveTo(x, y);
  p.lineTo(x + w, y);
  p.lineTo(x + w, y + h - w / 2);
  p.absarc(x + w / 2, y + h - w / 2, w / 2, 0, Math.PI, false);
  p.closePath();
  return p;
}

function extrude(shape: Shape, depth: number, bevel = 0) {
  return new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    curveSegments: 10,
  }).translate(0, 0, -depth / 2);
}

/** Двутавр: сечение балки противотанкового ежа. */
function iBeamShape(w: number, h: number, t: number) {
  return polygon([
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, -h / 2 + t],
    [t / 2, -h / 2 + t],
    [t / 2, h / 2 - t],
    [w / 2, h / 2 - t],
    [w / 2, h / 2],
    [-w / 2, h / 2],
    [-w / 2, h / 2 - t],
    [-t / 2, h / 2 - t],
    [-t / 2, -h / 2 + t],
    [-w / 2, -h / 2 + t],
  ]);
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

// ── Общие детали ────────────────────────────────────────────────────────────────────────

/** Тени: каждая деталь отбрасывает и принимает тень. */
const S = { castShadow: true, receiveShadow: true } as const;

interface Xform {
  p: Vec3;
  r?: Vec3;
  s?: Vec3;
}

const UP = new Vector3(0, 1, 0);

/** Стержень от a до b (единичный куб, вытянутый по Y): фермы, стрелы кранов, тетраэдры. */
function strut(a: Vec3, b: Vec3, thick: number): Xform {
  const va = new Vector3(...a);
  const d = new Vector3(...b).sub(va);
  const len = d.length();
  const q = new Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const e = new Euler().setFromQuaternion(q);
  const mid = va.addScaledVector(d, 0.5);
  return { p: [mid.x, mid.y, mid.z], r: [e.x, e.y, e.z], s: [thick, len, thick] };
}

/** Много одинаковых деталей одним вызовом отрисовки (обломки, ежи, переплёты, деревья). */
function Instances({
  geometry,
  material,
  items,
  shadows = true,
}: {
  geometry: BufferGeometry;
  material: Material;
  items: (Xform | Matrix4)[];
  shadows?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    items.forEach((it, k) => {
      if (it instanceof Matrix4) {
        mesh.setMatrixAt(k, it);
        return;
      }
      const { p, r = [0, 0, 0], s = [1, 1, 1] } = it;
      o.position.set(...p);
      o.rotation.set(...r);
      o.scale.set(...s);
      o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={shadows}
      receiveShadow={shadows}
    />
  );
}

/** Цвета рельефа сцены (sRGB): основной покров, скала на крутых склонах, пляж у воды, дно. */
interface Cover {
  base: string;
  rock: string;
  beach?: string;
  seabed?: string;
  /** У сцены есть вода: дно и пена у уреза (без воды низины остаются цветом покрова) */
  water?: boolean;
}

const FOAM = new Color('#cfc9ba');

/**
 * Рельеф сцены по функции высоты. Цвет вершины — по высоте и уклону: дно, пляж у воды,
 * скала на крутизне; полоса пены — на линии уреза пологих берегов (на крутых она дала бы зубцы сетки).
 */
function Ground({
  height,
  size,
  segments,
  cover,
}: {
  height: (x: number, z: number) => number;
  size: [number, number];
  segments: [number, number];
  cover: Cover;
}) {
  const { m } = useKit();
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(size[0], size[1], segments[0], segments[1]);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    const normal = g.attributes.normal as BufferAttribute;
    const base = new Color(cover.base);
    const rock = new Color(cover.rock);
    const beach = new Color(cover.beach ?? cover.base);
    const seabed = new Color(cover.seabed ?? '#1c2a33');
    const c = new Color();
    const colors = new Float32Array(pos.count * 3);
    const step = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i);
      const ny = normal.getY(i);
      c.copy(base);
      if (cover.beach) c.lerp(beach, 1 - step(WATER_Y + 0.08, WATER_Y + 0.2, h));
      c.lerp(rock, step(0.93, 0.72, ny));
      if (cover.water) {
        c.lerp(seabed, step(WATER_Y - 0.01, WATER_Y - 0.08, h));
        const foam = 1 - step(0, 0.045, Math.abs(h - WATER_Y));
        c.lerp(FOAM, foam * 0.7 * step(0.6, 0.92, ny));
      }
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(colors, 3));
    return g;
  }, [height, size, segments, cover]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={m.ground} receiveShadow />;
}

/** Глубокая синяя вода: мягкие волны нормалей, медленный дрейф ряби. */
export function Water({ size }: { size: [number, number] }) {
  const { t } = useKit();
  const ref = useRef<MeshPhysicalMaterial>(null);
  useFrame((_, delta) => {
    const map = ref.current?.normalMap;
    if (!map) return;
    map.offset.x += delta * 0.006;
    map.offset.y += delta * 0.004;
  });
  return (
    <mesh position-y={WATER_Y} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={size} />
      {/* Слабый зеркальный отклик: низкий ключевой свет не даёт белёсого пятна */}
      <meshPhysicalMaterial
        ref={ref}
        color={PALETTE.sea}
        roughness={0.3}
        metalness={0}
        specularIntensity={0.04}
        envMapIntensity={0.5}
        normalMap={t.water}
        normalScale={[0.3, 0.3]}
      />
    </mesh>
  );
}

// Размеры и сетки рельефов — константы: новый массив в пропсах пересобирал бы сетку
const SIZE_16x13: [number, number] = [16, 13];
const SIZE_16x14: [number, number] = [16, 14];
const SIZE_18x15: [number, number] = [18, 15];
const SEA_30: [number, number] = [30, 30];
const SEA_44: [number, number] = [44, 44];
const SEG_FINE: [number, number] = [320, 260];
const SEG_KURSK: [number, number] = [400, 325];

const COVER = {
  moscow: { base: '#8a857a', rock: '#5a554c' },
  midway: { base: '#8c826a', rock: '#6a6352', beach: '#8c826a', seabed: '#5d7a78', water: true },
  stalingrad: { base: '#4f493e', rock: '#3a352d', beach: '#62594a', water: true },
  kursk: { base: '#4a4b3b', rock: '#3e3a31' },
  normandy: { base: '#4b4c3d', rock: '#4a453b', beach: '#706754', water: true },
} satisfies Record<string, Cover>;

/**
 * Противотанковый ёж: три перекрещенных клёпаных двутавра (≈ 0,35 при scale 1) — матрицы
 * балок и заклёпок; top — точка крепления заряда (для береговых ежей).
 */
function hedgehog(at: Vec3, yaw: number, scale: number) {
  const base = new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(0, yaw, 0)),
    new Vector3(scale, scale, scale),
  );
  const core = new Matrix4()
    .makeTranslation(0, 0.17, 0)
    .multiply(new Matrix4().makeRotationFromEuler(new Euler(0.62, 0, 0.62)));
  const beamRot = [new Euler(0, 0, 0), new Euler(0, Math.PI / 2, 0), new Euler(Math.PI / 2, 0, 0)];
  const beams = beamRot.map((e) =>
    base.clone().multiply(core).multiply(new Matrix4().makeRotationFromEuler(e)),
  );
  // Заклёпки: по две на полке у концов каждой балки
  const rivet = new Vector3(0.012, 0.012, 0.012);
  const rivets = beams.flatMap((b) =>
    [-0.2, 0.2].map((z) =>
      b
        .clone()
        .multiply(new Matrix4().compose(new Vector3(0.018, 0.031, z), new Quaternion(), rivet)),
    ),
  );
  const top = new Vector3(0, 0.37, 0).applyMatrix4(base);
  return { beams, rivets, top };
}

function Hedgehogs({ list, mines = false }: { list: [Vec3, number, number][]; mines?: boolean }) {
  const { m, g } = useKit();
  const parts = useMemo(() => {
    const all = list.map(([at, yaw, scale]) => ({ ...hedgehog(at, yaw, scale), scale }));
    return {
      beams: all.flatMap((h) => h.beams),
      rivets: all.flatMap((h) => h.rivets),
      mines: all.map((h): Xform => ({
        p: [h.top.x, h.top.y - 0.02 * h.scale, h.top.z],
        s: [0.07 * h.scale, 0.07 * h.scale, 0.07 * h.scale],
      })),
    };
  }, [list]);
  return (
    <>
      <Instances geometry={g.iBeam} material={m.patina} items={parts.beams} />
      <Instances geometry={g.rivet} material={m.bronze} items={parts.rivets} shadows={false} />
      {mines && <Instances geometry={g.mine} material={m.deep} items={parts.mines} />}
    </>
  );
}

/** Кильватерный след / пенный след на синей воде. */
function Wake({ at, length = 1, width = 1 }: { at: Vec3; length?: number; width?: number }) {
  const { m, g } = useKit();
  return (
    <mesh
      geometry={g.wake}
      material={m.foam}
      position={[at[0], WATER_Y + 0.004, at[2]]}
      scale={[length, 1, width]}
    />
  );
}

/** Ели (instanced): тёмный конус и снеговая шапка. */
function Firs({ list }: { list: [x: number, y: number, z: number, h: number][] }) {
  const { m, g } = useKit();
  const items = useMemo(
    () => ({
      body: list.map(([x, y, z, h]): Xform => ({
        p: [x, y + h / 2, z],
        s: [h * 0.42, h, h * 0.42],
      })),
      cap: list.map(([x, y, z, h]): Xform => ({
        p: [x, y + h * 0.78, z],
        s: [h * 0.2, h * 0.44, h * 0.2],
      })),
    }),
    [list],
  );
  return (
    <>
      <Instances geometry={g.fir} material={m.fir} items={items.body} />
      <Instances geometry={g.fir} material={m.snowcap} items={items.cap} />
    </>
  );
}

// ── Москва, 1941: Спасская башня и стена, вал с ежами, овраг, лесополосы ────────────────

/** Стена с зубцами «ласточкин хвост» и арочными печурами: контур фасада, выдавленный на толщину. */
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
  for (let x = -length / 2 + 0.2; x < length / 2 - 0.2; x += 0.34) {
    s.holes.push(archPath(x, 0.08, 0.1, 0.19));
  }
  return s;
}

/** Нижний четверик башни с арочным проездом (сквозным). */
function gateShape() {
  const s = polygon([
    [-0.22, 0],
    [0.22, 0],
    [0.22, 0.8],
    [-0.22, 0.8],
  ]);
  s.holes.push(archPath(-0.07, 0.005, 0.14, 0.27));
  return s;
}

/** Ярусная Спасская башня: четверик с аркой, белокаменные пояса, часы с золочёными стрелками, шатёр. */
function SpasskayaTower({ at, scale }: { at: Vec3; scale: number }) {
  const { m, g } = useKit();
  const face = 0.161;
  const faces: { p: Vec3; r: Vec3; ring: Vec3; yaw: number }[] = [
    { p: [0, 0, face], r: [Math.PI / 2, 0, 0], ring: [0, 0, 0], yaw: 0 },
    { p: [0, 0, -face], r: [Math.PI / 2, 0, 0], ring: [0, 0, 0], yaw: Math.PI },
    { p: [face, 0, 0], r: [0, 0, Math.PI / 2], ring: [0, Math.PI / 2, 0], yaw: Math.PI / 2 },
    { p: [-face, 0, 0], r: [0, 0, Math.PI / 2], ring: [0, Math.PI / 2, 0], yaw: -Math.PI / 2 },
  ];
  // Белокаменные арочки-кокошники и пояски
  const arcade = useMemo(
    () =>
      [-1, 1].flatMap((side) =>
        [-0.12, 0, 0.12].flatMap((u): Xform[] => [
          { p: [u, 1.03, side * 0.182], s: [0.06, 0.16, 0.012] },
          { p: [side * 0.182, 1.03, u], s: [0.012, 0.16, 0.06] },
        ]),
      ),
    [],
  );
  const belts = useMemo(
    () => [0.28, 0.55].map((y): Xform => ({ p: [0, y, 0], s: [0.452, 0.018, 0.452] })),
    [],
  );
  return (
    <group position={at} scale={scale}>
      {/* extrude идёт от z = 0 к z = 0,44: сдвиг к центру */}
      <mesh {...S} material={m.stone} position-z={-0.22}>
        <extrudeGeometry args={[gateShape(), { depth: 0.44, bevelEnabled: false }]} />
      </mesh>
      <Instances geometry={g.box} material={m.ivory} items={belts} />
      <mesh {...S} material={m.ivory} position-y={0.82}>
        <boxGeometry args={[0.48, 0.04, 0.48]} />
      </mesh>
      <mesh {...S} material={m.stone} position-y={0.99}>
        <boxGeometry args={[0.36, 0.3, 0.36]} />
      </mesh>
      <Instances geometry={g.box} material={m.hole} items={arcade} shadows={false} />
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} {...S} material={m.ivory} position={[sx * 0.2, 0.92, sz * 0.2]}>
            <coneGeometry args={[0.035, 0.16, 6]} />
          </mesh>
        )),
      )}
      <mesh {...S} material={m.ivory} position-y={1.15}>
        <boxGeometry args={[0.38, 0.03, 0.38]} />
      </mesh>
      {/* Часовой ярус: циферблаты на четыре стороны, золочёные стрелки */}
      <group position-y={1.31}>
        <mesh {...S} material={m.stone}>
          <boxGeometry args={[0.32, 0.3, 0.32]} />
        </mesh>
        {faces.map((f, i) => (
          <group key={i}>
            <group position={f.p}>
              <mesh material={m.ivory} rotation={f.r}>
                <cylinderGeometry args={[0.1, 0.1, 0.012, 32]} />
              </mesh>
              <mesh material={m.gold} rotation={f.ring}>
                <torusGeometry args={[0.1, 0.008, 6, 32]} />
              </mesh>
            </group>
            <group rotation-y={f.yaw}>
              <mesh material={m.gold} position={[0, 0.025, face + 0.009]}>
                <boxGeometry args={[0.008, 0.06, 0.004]} />
              </mesh>
              <mesh material={m.gold} position={[0.018, 0, face + 0.009]} rotation-z={-0.9}>
                <boxGeometry args={[0.007, 0.045, 0.004]} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
      <mesh {...S} material={m.ivory} position-y={1.48}>
        <cylinderGeometry args={[0.2, 0.2, 0.04, 8]} />
      </mesh>
      <mesh {...S} material={m.stone} position-y={1.6}>
        <cylinderGeometry args={[0.15, 0.16, 0.2, 8]} />
      </mesh>
      {/* Арочки звона */}
      {Array.from({ length: 8 }, (_, k) => (k / 8) * Math.PI * 2 + Math.PI / 8).map((a) => (
        <mesh
          key={a}
          material={m.hole}
          position={[Math.sin(a) * 0.152, 1.6, Math.cos(a) * 0.152]}
          rotation-y={a}
        >
          <boxGeometry args={[0.05, 0.11, 0.01]} />
        </mesh>
      ))}
      <mesh {...S} material={m.ivory} position-y={1.71}>
        <cylinderGeometry args={[0.17, 0.17, 0.03, 8]} />
      </mesh>
      <mesh {...S} material={m.bronze} position-y={1.99}>
        <coneGeometry args={[0.17, 0.55, 8]} />
      </mesh>
      <mesh material={m.gold} position-y={2.32}>
        <cylinderGeometry args={[0.008, 0.012, 0.16, 6]} />
      </mesh>
    </group>
  );
}

function CornerTower({ at, height, scale }: { at: Vec3; height: number; scale: number }) {
  const { m } = useKit();
  return (
    <group position={at} scale={scale}>
      <mesh {...S} material={m.stone} position-y={height / 2}>
        <boxGeometry args={[0.3, height, 0.3]} />
      </mesh>
      <mesh {...S} material={m.ivory} position-y={height + 0.015}>
        <boxGeometry args={[0.34, 0.03, 0.34]} />
      </mesh>
      <mesh {...S} material={m.bronze} position-y={height + 0.22}>
        <coneGeometry args={[0.22, 0.4, 4]} />
      </mesh>
    </group>
  );
}

// Ежи на валу: башня ≈ 3,5, ёж ≈ 0,5 — в 7 раз ниже (бриф: в 6–8 раз)
const MOSCOW_HEDGEHOGS: [Vec3, number, number][] = (
  [
    [-3.2, 2.3, 0.3],
    [-2.1, 2.9, 1.1],
    [-1.1, 2.2, 2],
    [0.1, 3.0, 0.7],
    [1.2, 2.35, 1.6],
    [2.3, 2.95, 0.2],
    [3.3, 2.25, 1.3],
  ] as const
).map(([x, z, yaw]): [Vec3, number, number] => [[x, moscowGround(x, z) - 0.02, z], yaw, 1.4]);

const MOSCOW_FIRS = MOSCOW_TREES.map(([x, z], k): [number, number, number, number] => [
  x,
  moscowGround(x, z) - 0.02,
  z,
  0.7 + rand(k) * 0.45,
]);

export function MoscowStage() {
  const { m } = useKit();
  const wallZ = -0.9;
  return (
    <group>
      <Ground height={moscowGround} size={SIZE_16x13} segments={SEG_FINE} cover={COVER.moscow} />
      <mesh {...S} material={m.stone} position={[0, -0.05, wallZ]} scale={2.2}>
        <extrudeGeometry
          args={[kremlinWallShape(4.4, 0.42), { depth: 0.14, bevelEnabled: false }]}
        />
      </mesh>
      <CornerTower at={[-4.9, -0.05, wallZ + 0.15]} height={0.6} scale={2.2} />
      <CornerTower at={[4.9, -0.05, wallZ + 0.15]} height={0.52} scale={2.2} />
      <SpasskayaTower at={[0.7, -0.05, wallZ - 0.17]} scale={1.45} />
      <Hedgehogs list={MOSCOW_HEDGEHOGS} />
      <Firs list={MOSCOW_FIRS} />
    </group>
  );
}

// ── Мидуэй, 1942: авианосцы, эскорт, атолл с лагуной и полосой, трассы звеньев ─────────

/** Самолёт-силуэт вдоль +x: фюзеляж, кок и винт, крыло, стабилизатор, киль. */
function Aircraft({
  at,
  yaw = 0,
  pitch = 0,
  scale = 1,
}: {
  at: Vec3;
  yaw?: number;
  pitch?: number;
  scale?: number;
}) {
  const { m, g } = useKit();
  return (
    <group position={at} rotation={[0, yaw, pitch]} scale={scale}>
      <mesh geometry={g.fuselage} material={m.bronze} />
      <mesh geometry={g.spinner} material={m.patina} position-x={0.165} />
      <mesh geometry={g.blade} material={m.deep} position-x={0.152} />
      <mesh geometry={g.blade} material={m.deep} position-x={0.152} rotation-x={Math.PI / 2} />
      <mesh geometry={g.wing} material={m.bronze} position-x={0.04} />
      <mesh geometry={g.tailplane} material={m.bronze} position-x={-0.13} />
      <mesh geometry={g.tailFin} material={m.bronze} position={[-0.13, 0.025, 0]} />
    </group>
  );
}

/** Авианосец (длина ≈ 1,56 при scale 1): корпус со спонсонами, палуба с катапультами и разметкой, остров с радаром. */
function Carrier({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m, g } = useKit();
  const hull = useMemo(
    () =>
      polygon([
        [-0.75, -0.09],
        [0.4, -0.1],
        [0.62, -0.06],
        [0.78, 0],
        [0.62, 0.06],
        [0.4, 0.1],
        [-0.75, 0.09],
      ]),
    [],
  );
  const sponsons = useMemo(
    () =>
      [-1, 1].flatMap((side) =>
        [-0.55, -0.25, 0.1, 0.4].map((x): Xform => ({
          p: [x, 0.09, side * 0.145],
          s: [0.09, 0.025, 0.04],
        })),
      ),
    [],
  );
  const parked = [-0.62, -0.5, -0.38].flatMap((x) => [-0.07, 0.07].map((z): Vec3 => [x, 0.14, z]));
  return (
    <group position={[at[0], WATER_Y, at[2]]} rotation-y={yaw} scale={scale}>
      <mesh {...S} material={m.patina} rotation-x={-Math.PI / 2} position-y={-0.04}>
        <extrudeGeometry args={[hull, { depth: 0.14, bevelEnabled: false }]} />
      </mesh>
      <Instances geometry={g.box} material={m.patina} items={sponsons} />
      <mesh {...S} material={m.deep} position={[0, 0.115, 0]}>
        <boxGeometry args={[1.56, 0.02, 0.27]} />
      </mesh>
      {/* Разметка: осевая и поперечные полосы, площадки подъёмников, две катапульты у носа */}
      <mesh material={m.ivory} position={[0, 0.126, 0]}>
        <boxGeometry args={[1.4, 0.002, 0.006]} />
      </mesh>
      {[-0.6, -0.2, 0.3, 0.65].map((x) => (
        <mesh key={x} material={m.ivory} position={[x, 0.126, 0]}>
          <boxGeometry args={[0.006, 0.002, 0.25]} />
        </mesh>
      ))}
      {[-0.35, 0.15].map((x) => (
        <mesh key={x} material={m.bronze} position={[x, 0.126, 0]}>
          <boxGeometry args={[0.1, 0.002, 0.1]} />
        </mesh>
      ))}
      {[-0.05, 0.05].map((z) => (
        <mesh key={z} material={m.gold} position={[0.6, 0.127, z]}>
          <boxGeometry args={[0.26, 0.003, 0.008]} />
        </mesh>
      ))}
      {/* Остров: надстройка, дымовая труба, мачта с радаром */}
      <group position={[0.12, 0.125, -0.115]}>
        <mesh {...S} material={m.bronze} position-y={0.07}>
          <boxGeometry args={[0.18, 0.14, 0.05]} />
        </mesh>
        <mesh {...S} material={m.bronze} position={[0.02, 0.17, 0]}>
          <boxGeometry args={[0.1, 0.06, 0.045]} />
        </mesh>
        <mesh {...S} material={m.deep} position={[-0.06, 0.18, 0]}>
          <cylinderGeometry args={[0.025, 0.028, 0.1, 12]} />
        </mesh>
        <mesh material={m.bronze} position={[0.04, 0.29, 0]}>
          <cylinderGeometry args={[0.004, 0.006, 0.18, 6]} />
        </mesh>
        <mesh material={m.patina} position={[0.04, 0.34, 0]}>
          <boxGeometry args={[0.012, 0.045, 0.07]} />
        </mesh>
      </group>
      {parked.map((p, k) => (
        <Aircraft key={k} at={p} scale={0.28} />
      ))}
      <Wake at={[-0.75, 0, 0]} length={1.4} />
    </group>
  );
}

/** Эсминец эскорта (длина ≈ 0,8 при scale 1): узкий корпус, надстройка, две трубы, орудийные башни. */
function Destroyer({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m } = useKit();
  const hull = useMemo(
    () =>
      polygon([
        [-0.38, -0.035],
        [0.2, -0.04],
        [0.42, 0],
        [0.2, 0.04],
        [-0.38, 0.035],
      ]),
    [],
  );
  const turrets: [x: number, yaw: number][] = [
    [0.28, 0],
    [-0.26, Math.PI],
  ];
  return (
    <group position={[at[0], WATER_Y, at[2]]} rotation-y={yaw} scale={scale}>
      <mesh {...S} material={m.patina} rotation-x={-Math.PI / 2} position-y={-0.02}>
        <extrudeGeometry args={[hull, { depth: 0.06, bevelEnabled: false }]} />
      </mesh>
      <mesh {...S} material={m.bronze} position={[0.08, 0.07, 0]}>
        <boxGeometry args={[0.16, 0.05, 0.05]} />
      </mesh>
      <mesh material={m.bronze} position={[0.1, 0.13, 0]}>
        <cylinderGeometry args={[0.003, 0.004, 0.09, 5]} />
      </mesh>
      {[-0.04, -0.12].map((x) => (
        <mesh key={x} {...S} material={m.deep} position={[x, 0.08, 0]}>
          <cylinderGeometry args={[0.013, 0.015, 0.07, 10]} />
        </mesh>
      ))}
      {/* Орудийные башни: носовая и кормовая, со стволами */}
      {turrets.map(([x, ry]) => (
        <group key={x} position={[x, 0.055, 0]} rotation-y={ry}>
          <mesh {...S} material={m.bronze}>
            <cylinderGeometry args={[0.022, 0.026, 0.022, 10]} />
          </mesh>
          <mesh material={m.bronze} position={[0.035, 0.004, 0]} rotation-z={-Math.PI / 2}>
            <cylinderGeometry args={[0.003, 0.003, 0.05, 5]} />
          </mesh>
        </group>
      ))}
      <Wake at={[-0.38, 0, 0]} length={0.8} width={0.5} />
    </group>
  );
}

// Трассы звеньев: тонкие световые линии в небе, у головы трассы — самолёт
const FLIGHTS: Vec3[][] = [
  [
    [-7, 2.4, -5],
    [-3, 1.8, -2.5],
    [0.5, 1.3, -0.4],
    [2.6, 0.9, 1.4],
  ],
  [
    [-7.5, 2.8, -3.6],
    [-3.6, 2.2, -1.4],
    [-0.2, 1.7, 0.5],
    [1.8, 1.3, 2.2],
  ],
  [
    [-6, 3.2, -6.2],
    [-2.2, 2.7, -3.4],
    [1.2, 2.2, -1.3],
    [3.6, 1.8, 0.3],
  ],
];

function Flight({ points }: { points: Vec3[] }) {
  const { m } = useKit();
  const curve = useMemo(() => new CatmullRomCurve3(points.map((p) => new Vector3(...p))), [points]);
  const head = points[points.length - 1] as Vec3;
  const prev = points[points.length - 2] as Vec3;
  const dx = head[0] - prev[0];
  const dz = head[2] - prev[2];
  return (
    <>
      <mesh material={m.trail}>
        <tubeGeometry args={[curve, 96, 0.008, 5, false]} />
      </mesh>
      <Aircraft
        at={head}
        yaw={Math.atan2(-dz, dx)}
        pitch={Math.atan2(head[1] - prev[1], Math.hypot(dx, dz))}
        scale={0.9}
      />
    </>
  );
}

export function MidwayStage() {
  const { m } = useKit();
  // Полоса — на восточном острове атолла
  const sx = ATOLL.x + 0.75;
  const sz = ATOLL.z + 0.7;
  return (
    <group>
      <Ground height={midwayGround} size={SIZE_18x15} segments={SEG_FINE} cover={COVER.midway} />
      <Water size={SEA_44} />
      {/* Лагуна: бирюзово-синяя мель внутри рифа */}
      <mesh
        material={m.lagoon}
        position={[ATOLL.x, WATER_Y + 0.003, ATOLL.z]}
        rotation-x={-Math.PI / 2}
        scale={[1.15, 0.85, 1]}
      >
        <circleGeometry args={[ATOLL.reef - 0.12, 48]} />
      </mesh>
      <group position={[sx, midwayGround(sx, sz) + 0.006, sz]} rotation-y={0.35}>
        <mesh receiveShadow material={m.deep}>
          <boxGeometry args={[0.85, 0.012, 0.09]} />
        </mesh>
        {Array.from({ length: 7 }, (_, k) => -0.33 + k * 0.11).map((x) => (
          <mesh key={x} material={m.ivory} position={[x, 0.007, 0]}>
            <boxGeometry args={[0.05, 0.002, 0.006]} />
          </mesh>
        ))}
      </group>
      <Carrier at={[-1.4, 0, 0.8]} yaw={0.32} scale={2.2} />
      <Carrier at={[2.4, 0, -1.2]} yaw={0.22} scale={2.2} />
      <Destroyer at={[1.2, 0, 2.4]} yaw={0.3} scale={1.4} />
      <Destroyer at={[-3.8, 0, -1.4]} yaw={0.36} scale={1.4} />
      <Destroyer at={[4.6, 0, 1.2]} yaw={0.18} scale={1.4} />
      {FLIGHTS.map((f, k) => (
        <Flight key={k} points={f} />
      ))}
    </group>
  );
}

// ── Сталинград, 1942–1943: террасы берега, руины мельницы и цеха, краны, стрелы охвата ──

interface Facade {
  shape: Shape;
  windows: { x: number; y: number; arch: boolean }[];
}

const WIN_W = 0.075;
const WIN_H = 0.12;

/**
 * Фасад с обрушенным верхом (top — ломаная справа налево) и рядами проёмов ниже линии
 * обрушения; ряд archRow — арочные проёмы.
 */
function facade(width: number, top: Pt[], rows: number, cols: number, archRow = -1): Facade {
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
  const windows: Facade['windows'] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = ((c + 0.5) * width) / cols - WIN_W / 2;
      const y = r * 0.3 + 0.1;
      if (y + WIN_H + 0.04 > minTop(x, x + WIN_W)) continue;
      const arch = r === archRow;
      s.holes.push(arch ? archPath(x, y, WIN_W, WIN_H + 0.02) : rectPath(x, y, WIN_W, WIN_H));
      windows.push({ x, y, arch });
    }
  }
  return { shape: s, windows };
}

/** Переплёты окна: стойка и перекладина (у арочных — только стойка). */
function mullions(windows: Facade['windows'], z: number, skip: number): Xform[] {
  return windows
    .filter((_, k) => rand(k + skip) > 0.35) // часть рам выбита
    .flatMap(({ x, y, arch }): Xform[] => {
      const post: Xform = { p: [x + WIN_W / 2, y + WIN_H / 2, z], s: [0.006, WIN_H, 0.008] };
      const bar: Xform = { p: [x + WIN_W / 2, y + WIN_H * 0.62, z], s: [WIN_W, 0.006, 0.008] };
      return arch ? [post] : [post, bar];
    });
}

const WALL = 0.05;

/** Груда обломков у фундамента: плиты и кирпичи (в координатах здания). */
function rubble(cx: number, cz: number, n: number, seed: number, spread = 0.5): Xform[] {
  return Array.from({ length: n }, (_, k) => {
    const a = rand(k * 3 + seed) * Math.PI * 2;
    const d = rand(k * 3 + 1 + seed) * spread;
    const sz = 0.02 + rand(k * 3 + 2 + seed) * 0.06;
    const pile = (1 - d / spread) * 0.08;
    return {
      p: [cx + Math.cos(a) * d, sz / 2 + pile * rand(k + seed + 5), cz + Math.sin(a) * d * 0.7],
      r: [rand(k + 7 + seed) * 2, rand(k + 9 + seed) * 3, rand(k + 11 + seed)],
      s: [sz * 1.6, sz * 0.7, sz],
    };
  });
}

/** Мельница (по образу мельницы Гергардта): кирпичные фасады, арочные окна, перекрытия, балки. */
function Mill({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m, g } = useKit();
  const W = 1.2;
  const D = 0.7;
  const parts = useMemo(() => {
    const front = facade(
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
      0,
    );
    const back = facade(
      W,
      [
        [W, 0.7],
        [1.0, 0.92],
        [0, 0.92],
      ],
      3,
      8,
      0,
    );
    const gable = facade(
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
      0,
    );
    const broken = facade(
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
      0,
    );
    const frames = [
      ...mullions(front.windows, WALL / 2, 1).map((x): Xform => ({
        ...x,
        p: [x.p[0] - W / 2, x.p[1], x.p[2] + D / 2],
      })),
      ...mullions(back.windows, WALL / 2, 50).map((x): Xform => ({
        ...x,
        p: [x.p[0] - W / 2, x.p[1], x.p[2] - D / 2 + WALL],
      })),
    ];
    // Выступающие балки из обрушенных перекрытий
    const beams: Xform[] = [
      { p: [0.5, 0.6, 0.1], r: [0, 0, -0.25], s: [0.32, 0.018, 0.018] },
      { p: [0.48, 0.6, -0.12], r: [0, 0.1, -0.4], s: [0.3, 0.018, 0.018] },
      { p: [0.62, 0.3, 0.2], r: [0, -0.2, 0.15], s: [0.28, 0.018, 0.018] },
      { p: [0.18, 0.6, 0.22], r: [0, 0, -0.1], s: [0.22, 0.016, 0.016] },
    ];
    const debris = [
      ...rubble(W / 2 + 0.1, 0, 60, 3),
      ...rubble(-W / 2 - 0.05, D / 2 + 0.05, 24, 77, 0.3),
    ];
    return { front, back, gable, broken, frames, beams, debris };
  }, []);
  const opts = { depth: WALL, bevelEnabled: false };
  return (
    <group position={at} rotation-y={yaw} scale={scale}>
      <mesh {...S} material={m.stone} position={[-W / 2, 0, D / 2]}>
        <extrudeGeometry args={[parts.front.shape, opts]} />
      </mesh>
      <mesh {...S} material={m.stone} position={[-W / 2, 0, -D / 2 + WALL]}>
        <extrudeGeometry args={[parts.back.shape, opts]} />
      </mesh>
      <mesh {...S} material={m.stone} position={[-W / 2, 0, -D / 2]} rotation-y={-Math.PI / 2}>
        <extrudeGeometry args={[parts.gable.shape, opts]} />
      </mesh>
      <mesh
        {...S}
        material={m.stone}
        position={[W / 2 - WALL, 0, -D / 2]}
        rotation-y={-Math.PI / 2}
      >
        <extrudeGeometry args={[parts.broken.shape, opts]} />
      </mesh>
      <Instances geometry={g.box} material={m.patina} items={parts.frames} shadows={false} />
      {/* Перекрытия: нижнее целое, верхнее обрушено краем */}
      <mesh {...S} material={m.concrete} position={[0, 0.3, 0]}>
        <boxGeometry args={[W - 0.1, 0.03, D - 0.1]} />
      </mesh>
      <mesh {...S} material={m.concrete} position={[-0.2, 0.6, 0]}>
        <boxGeometry args={[0.7, 0.03, D - 0.1]} />
      </mesh>
      <mesh {...S} material={m.concrete} position={[0.32, 0.47, 0]} rotation-z={-0.45}>
        <boxGeometry args={[0.36, 0.03, D - 0.14]} />
      </mesh>
      <Instances geometry={g.box} material={m.patina} items={parts.beams} />
      <Instances geometry={g.box} material={m.concrete} items={parts.debris} />
    </group>
  );
}

/** Ферма перекрытия цеха: треугольная рама с решёткой (контур с проёмами). */
function trussShape(span: number, rise: number) {
  const s = polygon([
    [-span / 2, 0],
    [span / 2, 0],
    [0, rise],
  ]);
  const panels = 4;
  for (let k = 0; k < panels; k++) {
    const x0 = -span / 2 + (k * span) / panels;
    const x1 = x0 + span / panels;
    const yAt = (x: number) => rise * (1 - Math.abs(x) / (span / 2));
    const inset = 0.012;
    const p = new Path();
    const top = k < panels / 2 ? x1 - inset * 2 : x0 + inset * 2;
    p.moveTo(x0 + inset * 2, inset);
    p.lineTo(x1 - inset * 2, inset);
    p.lineTo(top, Math.max(inset * 2, yAt(top) - inset * 2.5));
    p.closePath();
    s.holes.push(p);
  }
  return s;
}

/** Корпус цеха: продольные стены с арочными окнами, ряд ферм, кровля уцелела лишь на части пролёта. */
function Workshop({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m, g } = useKit();
  const L = 2.2;
  const B = 0.8;
  const H = 0.42;
  const parts = useMemo(() => {
    const left = facade(
      L,
      [
        [L, 0.22],
        [1.7, 0.3],
        [1.5, H],
        [0, H],
      ],
      1,
      11,
      0,
    );
    const right = facade(
      L,
      [
        [L, H],
        [0.9, H],
        [0.75, 0.28],
        [0.5, 0.34],
        [0, H],
      ],
      1,
      11,
      0,
    );
    return {
      left,
      right,
      truss: trussShape(B, 0.22),
      frames: [
        ...mullions(left.windows, WALL * 0.4, 9).map((x): Xform => ({
          ...x,
          p: [x.p[0] - L / 2, x.p[1], x.p[2] + B / 2],
        })),
        ...mullions(right.windows, WALL * 0.4, 31).map((x): Xform => ({
          ...x,
          p: [x.p[0] - L / 2, x.p[1], x.p[2] - B / 2],
        })),
      ],
      debris: rubble(0.5, 0.05, 40, 101, 0.45),
    };
  }, []);
  const opts = { depth: WALL * 0.8, bevelEnabled: false };
  const trusses = [0.15, 0.45, 0.75, 1.05, 1.35];
  return (
    <group position={at} rotation-y={yaw} scale={scale}>
      <mesh {...S} material={m.stone} position={[-L / 2, 0, B / 2]}>
        <extrudeGeometry args={[parts.left.shape, opts]} />
      </mesh>
      <mesh {...S} material={m.stone} position={[-L / 2, 0, -B / 2]}>
        <extrudeGeometry args={[parts.right.shape, opts]} />
      </mesh>
      <Instances geometry={g.box} material={m.patina} items={parts.frames} shadows={false} />
      {trusses.map((x) => (
        <mesh
          key={x}
          {...S}
          material={m.patina}
          position={[-L / 2 + x, H, 0]}
          rotation-y={Math.PI / 2}
        >
          <extrudeGeometry args={[parts.truss, { depth: 0.015, bevelEnabled: false }]} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          {...S}
          material={m.concrete}
          position={[-L / 2 + 0.3, H + 0.11, side * 0.2]}
          rotation-x={side * -0.5}
        >
          <boxGeometry args={[0.6, 0.015, 0.46]} />
        </mesh>
      ))}
      <mesh {...S} material={m.concrete} position={[0.45, 0.12, 0.05]} rotation={[0.3, 0, 0.35]}>
        <boxGeometry args={[0.5, 0.015, 0.4]} />
      </mesh>
      <Instances geometry={g.box} material={m.concrete} items={parts.debris} />
    </group>
  );
}

/** Портальный кран: решётчатые ноги и стрела (стержни), кабина, противовес. */
function PortalCrane({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m, g } = useKit();
  const lattice = useMemo(() => {
    const out: Xform[] = [];
    const t = 0.012;
    // Ноги портала и связи
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        out.push(strut([sx * 0.1, 0, sz * 0.1], [sx * 0.08, 0.35, sz * 0.08], t));
    for (const sz of [-1, 1])
      out.push(strut([-0.1, 0, sz * 0.1], [0.08, 0.35, sz * 0.08], t * 0.7));
    // Стрела: два пояса и раскосы
    const root: Vec3 = [0.02, 0.72, 0];
    const tip: Vec3 = [0.68, 0.98, 0];
    const at3 = (u: number, z: number): Vec3 => [
      root[0] + (tip[0] - root[0]) * u,
      root[1] + (tip[1] - root[1]) * u,
      z,
    ];
    for (const z of [-0.025, 0.025]) out.push(strut(at3(0, z), at3(1, z * 0.4), t));
    for (let k = 0; k < 6; k++)
      out.push(strut(at3(k / 6, -0.025), at3((k + 1) / 6, 0.025), t * 0.6));
    return out;
  }, []);
  return (
    <group position={at} rotation-y={yaw} scale={scale}>
      <Instances geometry={g.box} material={m.patina} items={lattice} />
      <mesh {...S} material={m.patina} position-y={0.36}>
        <boxGeometry args={[0.24, 0.03, 0.24]} />
      </mesh>
      <mesh {...S} material={m.patina} position-y={0.52}>
        <boxGeometry args={[0.05, 0.28, 0.05]} />
      </mesh>
      <mesh {...S} material={m.deep} position={[-0.02, 0.68, 0]}>
        <boxGeometry args={[0.13, 0.09, 0.09]} />
      </mesh>
      <mesh {...S} material={m.concrete} position={[-0.2, 0.68, 0]}>
        <boxGeometry args={[0.08, 0.07, 0.07]} />
      </mesh>
      <mesh material={m.patina} position={[0.68, 0.83, 0]}>
        <cylinderGeometry args={[0.003, 0.003, 0.3, 4]} />
      </mesh>
    </group>
  );
}

/** Тактическая стрела охвата: дуга сужающейся ширины с наконечником (условный знак). */
function pincerShape(from: Pt, via: Pt, to: Pt, width: number) {
  const n = 32;
  const pt = (t: number): Pt => [
    (1 - t) ** 2 * from[0] + 2 * (1 - t) * t * via[0] + t * t * to[0],
    (1 - t) ** 2 * from[1] + 2 * (1 - t) * t * via[1] + t * t * to[1],
  ];
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const t = (k / n) * 0.9;
    const [x, y] = pt(t);
    const [x2, y2] = pt(Math.min(1, t + 0.01));
    const len = Math.hypot(x2 - x, y2 - y) || 1;
    const nx = -(y2 - y) / len;
    const ny = (x2 - x) / len;
    const w = width * (1 - 0.45 * t);
    left.push([x + nx * w, y + ny * w]);
    right.push([x - nx * w, y - ny * w]);
  }
  const [bx, by] = pt(0.9);
  const [tx, ty] = to;
  const len = Math.hypot(tx - bx, ty - by);
  const nx = -(ty - by) / len;
  const ny = (tx - bx) / len;
  const head: Pt[] = [
    [bx + nx * width * 1.6, by + ny * width * 1.6],
    [tx, ty],
    [bx - nx * width * 1.6, by - ny * width * 1.6],
  ];
  return polygon([...left, ...head, ...right.reverse()]);
}

const ARROW_OPTS = {
  depth: 0.04,
  bevelEnabled: true,
  bevelSize: 0.012,
  bevelThickness: 0.01,
  bevelSegments: 1,
};

export function StalingradStage() {
  const { m } = useKit();
  const bank = (x: number, z: number) => stalingradGround(x, z) - 0.02;
  const crane = (x: number): Vec3 => {
    const z = volgaZ(x) - 1.05;
    return [x, bank(x, z), z];
  };
  // Плоскость y = −z: после поворота −90° по X ось y контура смотрит в −z
  const arrows = useMemo(
    () => [
      pincerShape([-4.8, -0.3], [-4.6, 3.2], [-0.35, 2.8], 0.2),
      pincerShape([4.8, -0.3], [4.6, 3.2], [0.35, 2.8], 0.2),
    ],
    [],
  );
  return (
    <group>
      <Ground
        height={stalingradGround}
        size={SIZE_16x13}
        segments={SEG_FINE}
        cover={COVER.stalingrad}
      />
      <Water size={SEA_30} />
      <Mill at={[-0.9, bank(-0.9, -0.2), -0.2]} yaw={0.12} scale={2} />
      <Workshop at={[2.4, bank(2.4, -1), -1]} yaw={-0.35} scale={1.5} />
      <PortalCrane at={crane(-2.4)} yaw={-Math.PI / 2} scale={1.5} />
      <PortalCrane at={crane(0.9)} yaw={-Math.PI / 2 - 0.15} scale={1.5} />
      {/* Две встречные стрелы охвата — условный знак над плато */}
      {arrows.map((shape, k) => (
        <mesh key={k} material={m.tactical} rotation-x={-Math.PI / 2} position-y={1.05}>
          <extrudeGeometry args={[shape, ARROW_OPTS]} />
        </mesh>
      ))}
    </group>
  );
}

// ── Курск, 1943: лесостепь, эшелонированные траншеи с настилами, ров, капониры, танки ───

/** Танк (длина ≈ 0,63 со стволом при scale 1): ленты с катками, корпус, башня с командирской башенкой, пушка с дульным тормозом. */
function Tank({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m, g } = useKit();
  return (
    <group position={at} rotation-y={yaw} scale={scale}>
      {[-1, 1].map((side) => (
        <group key={side} position-z={side * 0.1}>
          <mesh {...S} geometry={g.track} material={m.deep} />
          {[-0.14, -0.07, 0, 0.07, 0.14].map((x) => (
            <mesh
              key={x}
              geometry={g.wheel}
              material={m.patina}
              position={[x, 0.045, side * 0.004]}
            />
          ))}
        </group>
      ))}
      <mesh {...S} geometry={g.tankHull} material={m.bronze} position-y={0.075} />
      <mesh {...S} geometry={g.turret} material={m.bronze} position={[-0.02, 0.18, 0]} />
      <mesh {...S} geometry={g.cupola} material={m.patina} position={[-0.06, 0.225, -0.03]} />
      <mesh {...S} geometry={g.hatch} material={m.patina} position={[-0.04, 0.215, 0.035]} />
      <mesh {...S} material={m.bronze} position={[0.075, 0.18, 0]}>
        <boxGeometry args={[0.04, 0.045, 0.06]} />
      </mesh>
      <mesh {...S} geometry={g.barrel} material={m.bronze} position={[0.25, 0.183, 0]} />
      <mesh {...S} geometry={g.brake} material={m.patina} position={[0.415, 0.183, 0]} />
    </group>
  );
}

/** Замаскированный капонир: П-образный земляной вал, открытый к тылу, накрытый сетью. */
function Caponier({ at, yaw }: { at: Vec3; yaw: number }) {
  const { m } = useKit();
  return (
    <group position={at} rotation-y={yaw}>
      <mesh {...S} material={m.earth} position={[0.42, 0.06, 0]} rotation-z={0.5}>
        <boxGeometry args={[0.24, 0.16, 0.62]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          {...S}
          material={m.earth}
          position={[0.02, 0.05, s * 0.32]}
          rotation-x={s * 0.5}
        >
          <boxGeometry args={[0.78, 0.13, 0.2]} />
        </mesh>
      ))}
      {/* Маскировочная сеть: полотно над передней половиной */}
      <mesh {...S} material={m.net} position={[0.22, 0.2, 0]} rotation-z={-0.18}>
        <boxGeometry args={[0.5, 0.008, 0.72]} />
      </mesh>
    </group>
  );
}

const KURSK_DUG_IN: [number, number][] = [
  [-2.6, -0.3],
  [0, -0.15],
  [2.6, -0.35],
];
const KURSK_ATTACK: [number, number][] = [
  [0, -3.4],
  [-1.3, -3.9],
  [1.3, -3.9],
  [-2.6, -4.4],
  [2.6, -4.4],
];
// Перелески лесостепи: дальние куртины деревьев (x, z, число деревьев)
const KURSK_GROVES: [number, number, number][] = [
  [-5.6, -3.2, 14],
  [5.4, -2.4, 12],
  [-4.8, 1.2, 8],
  [5.8, 2.2, 10],
];

export function KurskStage() {
  const { m, g } = useKit();
  const y = (x: number, z: number) => kurskGround(x, z) - 0.01;
  const details = useMemo(() => {
    // Настилы: поперечные доски по дну траншей
    const planks = KURSK_TRENCHES.flatMap((line) =>
      line.slice(1).flatMap((b, k): Xform[] => {
        const a = line[k] as Pt;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
        const n = Math.floor(len / 0.09);
        return Array.from({ length: n }, (_, i) => {
          const u = (i + 0.5) / n;
          const px = a[0] + (b[0] - a[0]) * u;
          const pz = a[1] + (b[1] - a[1]) * u;
          return {
            p: [px, kurskGround(px, pz) + 0.006, pz],
            r: [0, yaw, 0],
            s: [0.025, 0.008, 0.07],
          };
        });
      }),
    );
    const trees = KURSK_GROVES.flatMap(([cx, cz, n], gi) =>
      Array.from({ length: n }, (_, k): Xform => {
        const a = rand(gi * 50 + k) * Math.PI * 2;
        const d = Math.sqrt(rand(gi * 50 + k + 17)) * 0.7;
        const x = cx + Math.cos(a) * d;
        const z = cz + Math.sin(a) * d * 0.7;
        const sz = 0.22 + rand(gi * 50 + k + 33) * 0.16;
        return { p: [x, kurskGround(x, z) + sz * 0.6, z], s: [sz, sz * 1.15, sz] };
      }),
    );
    return { planks, trees };
  }, []);
  return (
    <group>
      <Ground height={kurskGround} size={SIZE_16x13} segments={SEG_KURSK} cover={COVER.kursk} />
      <Instances geometry={g.box} material={m.patina} items={details.planks} shadows={false} />
      <Instances geometry={g.crown} material={m.crown} items={details.trees} />
      {KURSK_DUG_IN.map(([x, z]) => (
        <group key={x}>
          <Caponier at={[x, y(x, z), z]} yaw={Math.PI / 2} />
          <Tank at={[x, y(x, z) - 0.04, z]} yaw={Math.PI / 2} scale={1.1} />
        </group>
      ))}
      {KURSK_ATTACK.map(([x, z], k) => (
        <Tank
          key={k}
          at={[x, y(x, z), z]}
          yaw={-Math.PI / 2 + (k % 2 ? 0.06 : -0.05)}
          scale={1.1}
        />
      ))}
    </group>
  );
}

// ── Нормандия, 1944: пологий берег, ДОТы в склоне, ежи и тетраэдры, катера, аэростаты ──

/** ДОТ, утопленный в склон: каземат с козырьком, скошенная амбразура, обсыпка и бруствер (лицом к морю). */
function Bunker({ at, scale }: { at: Vec3; scale: number }) {
  const { m, g } = useKit();
  return (
    <group position={at} scale={scale}>
      {/* Обсыпка грунтом поверх и за казематом */}
      <mesh {...S} material={m.earth} position={[0, 0.1, -0.1]} scale={[0.7, 0.32, 0.55]}>
        <sphereGeometry args={[0.5, 16, 10]} />
      </mesh>
      <group rotation-y={-Math.PI / 2}>
        <mesh {...S} geometry={g.bunker} material={m.concrete} />
        {/* Скошенная амбразура: щель в лобовой стене под козырьком */}
        <mesh material={m.hole} position={[0.18, 0.1, 0]} rotation-z={0.35}>
          <boxGeometry args={[0.03, 0.022, 0.18]} />
        </mesh>
      </group>
      {/* Бруствер перед амбразурой */}
      <mesh {...S} material={m.earth} position={[0, 0.02, 0.3]} rotation-x={-0.4}>
        <boxGeometry args={[0.42, 0.06, 0.1]} />
      </mesh>
    </group>
  );
}

/** Десантный катер LCVP: корпус, борта, рубка с бронещитками, аппарель, пенный след. */
function Lcvp({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m } = useKit();
  return (
    <group position={[at[0], WATER_Y, at[2]]} rotation-y={yaw} scale={scale}>
      <mesh {...S} material={m.patina} position-y={0.015}>
        <boxGeometry args={[0.36, 0.06, 0.14]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} {...S} material={m.bronze} position={[0, 0.07, s * 0.064]}>
          <boxGeometry args={[0.36, 0.05, 0.012]} />
        </mesh>
      ))}
      {/* Аппарель в носу */}
      <mesh {...S} material={m.bronze} position={[0.19, 0.06, 0]} rotation-z={-0.12}>
        <boxGeometry args={[0.014, 0.1, 0.13]} />
      </mesh>
      {/* Рубка рулевого и бронещитки */}
      <mesh {...S} material={m.bronze} position={[-0.15, 0.1, 0]}>
        <boxGeometry args={[0.06, 0.05, 0.12]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={m.patina} position={[-0.13, 0.13, s * 0.035]}>
          <boxGeometry args={[0.004, 0.03, 0.03]} />
        </mesh>
      ))}
      <mesh material={m.deep} position={[0, 0.052, 0]}>
        <boxGeometry args={[0.3, 0.004, 0.115]} />
      </mesh>
      <Wake at={[-0.18, 0, 0]} length={0.9} width={1.2} />
    </group>
  );
}

/** Аэростат заграждения высоко в дымке: полупрозрачный силуэт со стабилизаторами и тросом. */
function Balloon({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m, g } = useKit();
  const h = at[1] - WATER_Y;
  return (
    <group position={at}>
      <group rotation-y={yaw} scale={scale}>
        <mesh geometry={g.balloon} material={m.haze} position-x={0.15} />
        <mesh
          geometry={g.fin}
          material={m.haze}
          position={[-0.1, 0.05, 0]}
          rotation-x={Math.PI / 2}
        />
        <mesh geometry={g.fin} material={m.haze} position={[-0.1, -0.035, 0.035]} rotation-x={-1} />
        <mesh geometry={g.fin} material={m.haze} position={[-0.1, -0.035, -0.035]} rotation-x={1} />
      </group>
      <mesh material={m.haze} position-y={-h / 2}>
        <cylinderGeometry args={[0.004, 0.004, h, 4]} />
      </mesh>
    </group>
  );
}

// Береговые ежи с зарядами — на отмели у уреза; тетраэдры — ближе к воде
const NORMANDY_HEDGEHOGS: [Vec3, number, number][] = Array.from({ length: 16 }, (_, k) => {
  const x = -5 + k * 0.66 + (rand(k) - 0.5) * 0.3;
  const z = shoreZ(x) - 0.9 + rand(k + 20) * 0.7;
  return [[x, normandyGround(x, z) - 0.01, z], rand(k + 40) * 3, 0.7];
});

/** Противодесантный тетраэдр: шесть балок между четырьмя вершинами. */
function tetrahedron(cx: number, cz: number, size: number, yaw: number): Xform[] {
  const y0 = normandyGround(cx, cz) - 0.01;
  const [a, b, c] = [0, 1, 2].map((k): Vec3 => {
    const t = yaw + (k * Math.PI * 2) / 3;
    return [cx + Math.cos(t) * size * 0.58, y0, cz + Math.sin(t) * size * 0.58];
  }) as [Vec3, Vec3, Vec3];
  const apex: Vec3 = [cx, y0 + size * 0.82, cz];
  return (
    [
      [a, b],
      [b, c],
      [c, a],
      [a, apex],
      [b, apex],
      [c, apex],
    ] as [Vec3, Vec3][]
  ).map(([p, q]) => strut(p, q, 0.022));
}

const NORMANDY_TETRA: Xform[] = Array.from({ length: 10 }, (_, k) => {
  const x = -4.6 + k * 1.02 + (rand(k + 60) - 0.5) * 0.3;
  return tetrahedron(x, shoreZ(x) - 0.2 + rand(k + 70) * 0.3, 0.32, rand(k + 80) * 2);
}).flat();

export function NormandyStage() {
  const { m, g } = useKit();
  // Широкая полоса прибоя: несколько рядов пены вдоль уреза
  const surf = useMemo(
    () =>
      [0.06, 0.32, 0.62, 0.98].flatMap((dz, row) =>
        Array.from({ length: 8 }, (_, k): Xform => {
          const x = -6.4 + k * 1.8 + row * 0.5;
          return {
            p: [x, WATER_Y + 0.006, shoreZ(x) + dz + 0.06 * Math.sin(x * 0.9 + row)],
            r: [0, 0.05 * Math.sin(k + row), 0],
            s: [1.7, 0.004, 0.05 - row * 0.009],
          };
        }),
      ),
    [],
  );
  // ДОТы в середине склона
  const slopeZ = -0.55;
  return (
    <group>
      <Ground
        height={normandyGround}
        size={SIZE_16x14}
        segments={SEG_FINE}
        cover={COVER.normandy}
      />
      <Water size={SEA_30} />
      <Bunker at={[-1.7, normandyGround(-1.7, slopeZ) - 0.2, slopeZ]} scale={2} />
      <Bunker at={[1.9, normandyGround(1.9, slopeZ - 0.1) - 0.2, slopeZ - 0.1]} scale={2} />
      <Bunker at={[5, normandyGround(5, BLUFF.top + 0.4) - 0.16, BLUFF.top + 0.4]} scale={1.6} />
      <Hedgehogs list={NORMANDY_HEDGEHOGS} mines />
      <Instances geometry={g.box} material={m.patina} items={NORMANDY_TETRA} />
      <Instances geometry={g.box} material={m.foam} items={surf} shadows={false} />
      {(
        [
          [-2.4, 3.7],
          [0.2, 4.2],
          [2.7, 3.6],
        ] as const
      ).map(([x, z]) => (
        <Lcvp key={x} at={[x, 0, z]} yaw={Math.PI / 2 + x * 0.03} scale={2} />
      ))}
      {(
        [
          [0.4, 2.2, 1.4],
          [2.2, 2.6, 0.2],
          [3.8, 2.1, 1.6],
        ] as const
      ).map(([x, y, z]) => (
        <Balloon key={x} at={[x, y, z]} yaw={0.4 + x * 0.1} scale={3} />
      ))}
    </group>
  );
}
