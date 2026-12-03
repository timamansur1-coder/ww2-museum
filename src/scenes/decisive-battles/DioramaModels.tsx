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
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  type InstancedMesh,
  LatheGeometry,
  type Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  NoColorSpace,
  Object3D,
  Path,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  type Texture,
  Vector2,
  Vector3,
  type BufferGeometry,
} from 'three';
import {
  CLIFF_Z,
  kurskGround,
  moscowGround,
  normandyGround,
  stalingradGround,
  type Vec3,
  WATER_Y,
} from './diorama';

/**
 * Диорамы «Пяти решающих кампаний» (Этап 5.5): архитектурно-музейные макеты из примитивов
 * three в одной палитре — графит, патинированная бронза, слоновая кость, бордо только
 * для тактических знаков. Каждая кампания — отдельная сцена в своём масштабе. Без людей.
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
  // Рябь: нормали из производных шума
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

// Палитра экспозиции (бриф ревью): графит, бронза, слоновая кость, бордо
export const PALETTE = {
  black: '#0a0a09',
  graphite: '#2a2824',
  graphiteDeep: '#181715',
  bronze: '#c8b896',
  ivory: '#efe8d8',
  tactical: '#7a2323',
  amber: '#e0a453',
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
    terrain: matte(PALETTE.graphite, { bumpMap: t.relief, bumpScale: 1.4 }),
    land: matte('#57524a', { bumpMap: t.relief, bumpScale: 1 }),
    snow: matte('#57534a', { bumpMap: t.relief, bumpScale: 1.2 }),
    stone: matte(PALETTE.graphite, { bumpMap: t.brick, bumpScale: 0.8 }),
    concrete: matte('#33302b', { bumpScale: 2 }),
    deep: matte(PALETTE.graphiteDeep),
    hole: new MeshStandardMaterial({ color: PALETTE.black, roughness: 1 }),
    bronze: metal(PALETTE.bronze),
    patina: metal('#8f8166', { roughness: 0.48 }),
    ivory: metal(PALETTE.ivory, { metalness: 0.15, roughness: 0.5 }),
    tactical: new MeshStandardMaterial({
      color: PALETTE.tactical,
      emissive: PALETTE.tactical,
      emissiveIntensity: 0.6,
      metalness: 0.3,
      roughness: 0.45,
    }),
    foam: new MeshBasicMaterial({
      color: PALETTE.ivory,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
    }),
    haze: new MeshStandardMaterial({
      color: PALETTE.ivory,
      roughness: 0.6,
      transparent: true,
      opacity: 0.22,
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
  // Профиль аэростата: гладкое веретено, тупой нос и сужение к оперению
  const balloonProfile = Array.from({ length: 17 }, (_, k) => {
    const t = k / 16;
    return new Vector2(0.08 * Math.sin(Math.PI * t) ** 0.8 * (1 - 0.25 * t), t * 0.31);
  });
  const g = {
    box: new BoxGeometry(1, 1, 1),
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
    barrel: new CylinderGeometry(0.007, 0.009, 0.32, 8).rotateZ(-Math.PI / 2),
    muzzle: new CylinderGeometry(0.012, 0.012, 0.03, 8).rotateZ(-Math.PI / 2),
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
    fin: new BoxGeometry(0.07, 0.004, 0.09),
    wake: new ShapeGeometry(
      polygon([
        [0, -0.05],
        [0, 0.05],
        [-0.7, 0.16],
        [-0.7, -0.16],
      ]),
    ).rotateX(-Math.PI / 2),
    fuselage: new CylinderGeometry(0.022, 0.012, 0.3, 10).rotateZ(Math.PI / 2),
    wing: new BoxGeometry(0.07, 0.007, 0.38),
    tailplane: new BoxGeometry(0.04, 0.005, 0.13),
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

/** Много одинаковых деталей одним вызовом отрисовки (обломки, переплёты, прибой). */
function Instances({
  geometry,
  material,
  items,
  shadows = true,
}: {
  geometry: BufferGeometry;
  material: Material;
  items: Xform[];
  shadows?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    items.forEach(({ p, r = [0, 0, 0], s = [1, 1, 1] }, k) => {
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

// Размеры и сетки рельефов — константы: новый массив в пропсах пересобирал бы сетку
const SIZE_16x13: [number, number] = [16, 13];
const SIZE_16x14: [number, number] = [16, 14];
const SEG_MID: [number, number] = [200, 160];
const SEG_KURSK: [number, number] = [400, 325];
const SEG_NORMANDY: [number, number] = [220, 200];

/** Рельеф сцены по функции высоты: сетка плоскости, нормали пересчитаны. */
function Ground({
  height,
  size,
  segments,
  material,
}: {
  height: (x: number, z: number) => number;
  size: [number, number];
  segments: [number, number];
  material: Material;
}) {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(size[0], size[1], segments[0], segments[1]);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, [height, size, segments]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} receiveShadow />;
}

/** Тёмная зеркальная гладь: обсидиановое стекло с медленной рябью нормалей. */
function Water({ size = 30 }: { size?: number }) {
  const { t } = useKit();
  const ref = useRef<MeshStandardMaterial>(null);
  // Рябь: медленный сдвиг карты нормалей
  useFrame((_, delta) => {
    const map = ref.current?.normalMap;
    if (!map) return;
    map.offset.x += delta * 0.006;
    map.offset.y += delta * 0.004;
  });
  return (
    <mesh position-y={WATER_Y} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[size, size]} />
      <meshStandardMaterial
        ref={ref}
        color="#0d0e0e"
        roughness={0.12}
        metalness={0.8}
        normalMap={t.water}
        normalScale={[0.35, 0.35]}
      />
    </mesh>
  );
}

/** Противотанковый «ёж»: три перекрещенных двутавра (≈ 0,35 при scale 1). */
function Hedgehog({ at, yaw = 0, scale = 1 }: { at: Vec3; yaw?: number; scale?: number }) {
  const { m, g } = useKit();
  return (
    <group position={at} rotation-y={yaw} scale={scale}>
      <group position-y={0.17} rotation={[0.62, 0, 0.62]}>
        <mesh {...S} geometry={g.iBeam} material={m.patina} />
        <mesh {...S} geometry={g.iBeam} material={m.patina} rotation-y={Math.PI / 2} />
        <mesh {...S} geometry={g.iBeam} material={m.patina} rotation-x={Math.PI / 2} />
      </group>
    </group>
  );
}

/** Кильватерный след. */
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

// ── Москва, 1941: Спасская башня и стена, бруствер с ежами ─────────────────────────────

/** Стена с зубцами «ласточкин хвост»: контур фасада, выдавленный на толщину. */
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
  // Ниши-«печуры» вдоль стены
  for (let x = -length / 2 + 0.2; x < length / 2 - 0.2; x += 0.34) {
    const p = new Path();
    p.moveTo(x, 0.08);
    p.lineTo(x + 0.1, 0.08);
    p.lineTo(x + 0.1, 0.22);
    p.absarc(x + 0.05, 0.22, 0.05, 0, Math.PI, false);
    p.closePath();
    s.holes.push(p);
  }
  return s;
}

/** Нижний четверик башни с проездной аркой (сквозной). */
function gateShape() {
  const s = polygon([
    [-0.22, 0],
    [0.22, 0],
    [0.22, 0.8],
    [-0.22, 0.8],
  ]);
  const arch = new Path();
  arch.moveTo(-0.07, 0.005);
  arch.lineTo(0.07, 0.005);
  arch.lineTo(0.07, 0.2);
  arch.absarc(0, 0.2, 0.07, 0, Math.PI, false);
  arch.closePath();
  s.holes.push(arch);
  return s;
}

/** Ярусная Спасская башня: четверик с аркой, белокаменные ярусы, часы, шатёр (высота ≈ 2,4). */
function SpasskayaTower({ at, scale }: { at: Vec3; scale: number }) {
  const { m } = useKit();
  const face = 0.161;
  const faces: { p: Vec3; r: Vec3; ring: Vec3 }[] = [
    { p: [0, 0, face], r: [Math.PI / 2, 0, 0], ring: [0, 0, 0] },
    { p: [0, 0, -face], r: [Math.PI / 2, 0, 0], ring: [0, 0, 0] },
    { p: [face, 0, 0], r: [0, 0, Math.PI / 2], ring: [0, Math.PI / 2, 0] },
    { p: [-face, 0, 0], r: [0, 0, Math.PI / 2], ring: [0, Math.PI / 2, 0] },
  ];
  // Белокаменные арочки-кокошники яруса над четвериком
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
  const { g } = useKit();
  return (
    <group position={at} scale={scale}>
      {/* extrude идёт от z = 0 к z = 0,44: сдвиг к центру */}
      <mesh {...S} material={m.stone} position-z={-0.22}>
        <extrudeGeometry args={[gateShape(), { depth: 0.44, bevelEnabled: false }]} />
      </mesh>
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
      {/* Часовой ярус: циферблаты на четыре стороны */}
      <group position-y={1.31}>
        <mesh {...S} material={m.stone}>
          <boxGeometry args={[0.32, 0.3, 0.32]} />
        </mesh>
        {faces.map((f, i) => (
          <group key={i} position={f.p}>
            <mesh material={m.ivory} rotation={f.r}>
              <cylinderGeometry args={[0.1, 0.1, 0.012, 32]} />
            </mesh>
            <mesh material={m.bronze} rotation={f.ring}>
              <torusGeometry args={[0.1, 0.008, 6, 32]} />
            </mesh>
          </group>
        ))}
        <mesh material={m.hole} position={[0, 0.025, 0.169]}>
          <boxGeometry args={[0.008, 0.06, 0.004]} />
        </mesh>
        <mesh material={m.hole} position={[0.02, 0, 0.169]} rotation-z={-0.6}>
          <boxGeometry args={[0.006, 0.05, 0.004]} />
        </mesh>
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
      <mesh material={m.bronze} position-y={2.32}>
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

// Ежи на бруствере: башня ≈ 3,5, ёж ≈ 0,5 — в 7 раз ниже (бриф: в 6–8 раз)
const MOSCOW_HEDGEHOGS: [number, number, number][] = [
  [-3.2, 2.3, 0.3],
  [-2.1, 2.9, 1.1],
  [-1.1, 2.2, 2],
  [0.1, 3.0, 0.7],
  [1.2, 2.35, 1.6],
  [2.3, 2.95, 0.2],
  [3.3, 2.25, 1.3],
];

export function MoscowStage() {
  const { m } = useKit();
  const wallZ = -0.9;
  return (
    <group>
      <Ground height={moscowGround} size={SIZE_16x13} segments={SEG_MID} material={m.snow} />
      <mesh {...S} material={m.stone} position={[0, -0.05, wallZ]} scale={2.2}>
        <extrudeGeometry
          args={[kremlinWallShape(4.4, 0.42), { depth: 0.14, bevelEnabled: false }]}
        />
      </mesh>
      <CornerTower at={[-4.9, -0.05, wallZ + 0.15]} height={0.6} scale={2.2} />
      <CornerTower at={[4.9, -0.05, wallZ + 0.15]} height={0.52} scale={2.2} />
      <group position={[0.7, -0.05, wallZ + 0.15]}>
        <SpasskayaTower at={[0, 0, -0.32]} scale={1.45} />
      </group>
      {MOSCOW_HEDGEHOGS.map(([x, z, yaw]) => (
        <Hedgehog key={x} at={[x, moscowGround(x, z) - 0.02, z]} yaw={yaw} scale={1.4} />
      ))}
    </group>
  );
}

// ── Мидуэй, 1942: авианосцы и эскорт на открытой воде, трассы эскадрилий ───────────────

/** Авианосец (длина ≈ 1,56 при scale 1): корпус, полётная палуба с разметкой, остров. */
function Carrier({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m } = useKit();
  const hull = polygon([
    [-0.75, -0.09],
    [0.4, -0.1],
    [0.62, -0.06],
    [0.78, 0],
    [0.62, 0.06],
    [0.4, 0.1],
    [-0.75, 0.09],
  ]);
  return (
    <group position={[at[0], WATER_Y, at[2]]} rotation-y={yaw} scale={scale}>
      <mesh {...S} material={m.patina} rotation-x={-Math.PI / 2} position-y={-0.04}>
        <extrudeGeometry args={[hull, { depth: 0.14, bevelEnabled: false }]} />
      </mesh>
      <mesh {...S} material={m.deep} position={[0, 0.115, 0]}>
        <boxGeometry args={[1.56, 0.02, 0.27]} />
      </mesh>
      {/* Разметка: осевая и поперечные полосы, площадки подъёмников */}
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
      {/* Остров: надстройка, труба, мачта */}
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
      </group>
      <Wake at={[-0.75, 0, 0]} length={1.4} />
    </group>
  );
}

/** Эсминец эскорта (длина ≈ 0,8 при scale 1): узкий корпус, надстройка, две трубы, башни. */
function Destroyer({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m } = useKit();
  const hull = polygon([
    [-0.38, -0.035],
    [0.2, -0.04],
    [0.42, 0],
    [0.2, 0.04],
    [-0.38, 0.035],
  ]);
  return (
    <group position={[at[0], WATER_Y, at[2]]} rotation-y={yaw} scale={scale}>
      <mesh {...S} material={m.patina} rotation-x={-Math.PI / 2} position-y={-0.02}>
        <extrudeGeometry args={[hull, { depth: 0.06, bevelEnabled: false }]} />
      </mesh>
      <mesh {...S} material={m.bronze} position={[0.08, 0.07, 0]}>
        <boxGeometry args={[0.16, 0.05, 0.05]} />
      </mesh>
      {[-0.04, -0.12].map((x) => (
        <mesh key={x} {...S} material={m.deep} position={[x, 0.08, 0]}>
          <cylinderGeometry args={[0.013, 0.015, 0.07, 10]} />
        </mesh>
      ))}
      {[0.28, -0.26].map((x) => (
        <mesh key={x} {...S} material={m.bronze} position={[x, 0.055, 0]}>
          <boxGeometry args={[0.04, 0.02, 0.035]} />
        </mesh>
      ))}
      <Wake at={[-0.38, 0, 0]} length={0.8} width={0.5} />
    </group>
  );
}

/** Палубный самолёт-силуэт. */
function Aircraft({ at, dir }: { at: Vec3; dir: Vec3 }) {
  const { m, g } = useKit();
  const ref = useRef<Object3D>(null);
  useLayoutEffect(() => {
    ref.current?.lookAt(new Vector3(at[0] + dir[0], at[1] + dir[1], at[2] + dir[2]));
  }, [at, dir]);
  return (
    <group position={at} ref={ref}>
      {/* Модель смотрит вдоль +x, lookAt — вдоль +z */}
      <group rotation-y={-Math.PI / 2} scale={0.8}>
        <mesh geometry={g.fuselage} material={m.bronze} />
        <mesh geometry={g.wing} material={m.bronze} position-x={0.04} />
        <mesh geometry={g.tailplane} material={m.bronze} position-x={-0.13} />
      </group>
    </group>
  );
}

// Трассы звеньев: тонкие световые линии в небе, у головы трассы — силуэт самолёта
const FLIGHTS: Vec3[][] = [
  [
    [-7, 3.7, -5],
    [-3, 3.1, -2.5],
    [0.5, 2.6, -0.4],
    [2.6, 2.2, 1.4],
  ],
  [
    [-7.5, 4.1, -3.6],
    [-3.6, 3.5, -1.4],
    [-0.2, 3.0, 0.5],
    [1.8, 2.6, 2.2],
  ],
  [
    [-6, 4.5, -6.2],
    [-2.2, 4.0, -3.4],
    [1.2, 3.5, -1.3],
    [3.6, 3.1, 0.3],
  ],
];

function Flight({ points }: { points: Vec3[] }) {
  const { m } = useKit();
  const curve = useMemo(() => new CatmullRomCurve3(points.map((p) => new Vector3(...p))), [points]);
  const head = points[points.length - 1] as Vec3;
  const prev = points[points.length - 2] as Vec3;
  const dir: Vec3 = [head[0] - prev[0], head[1] - prev[1], head[2] - prev[2]];
  return (
    <>
      <mesh material={m.trail}>
        <tubeGeometry args={[curve, 96, 0.008, 5, false]} />
      </mesh>
      <Aircraft at={head} dir={dir} />
    </>
  );
}

export function MidwayStage() {
  return (
    <group>
      <Water size={44} />
      <Carrier at={[-1.4, 0, 0.8]} yaw={0.32} scale={2.2} />
      <Carrier at={[2.6, 0, -2]} yaw={0.22} scale={2.2} />
      <Destroyer at={[1.2, 0, 2.4]} yaw={0.3} scale={1.4} />
      <Destroyer at={[-3.8, 0, -1.6]} yaw={0.36} scale={1.4} />
      <Destroyer at={[4.6, 0, 0.6]} yaw={0.18} scale={1.4} />
      {FLIGHTS.map((f, k) => (
        <Flight key={k} points={f} />
      ))}
    </group>
  );
}

// ── Сталинград, 1942–1943: высокий берег Волги, руины мельницы и цеха, стрелы охвата ────

interface Facade {
  shape: Shape;
  windows: [x: number, y: number][];
}

const WIN_W = 0.075;
const WIN_H = 0.12;

/** Фасад с обрушенным верхом (top — ломаная справа налево) и рядами проёмов ниже линии обрушения. */
function facade(width: number, top: Pt[], rows: number, cols: number, floor = 0.3): Facade {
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
  const windows: [number, number][] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = ((c + 0.5) * width) / cols - WIN_W / 2;
      const y = r * floor + 0.1;
      if (y + WIN_H + 0.04 > minTop(x, x + WIN_W)) continue;
      s.holes.push(rectPath(x, y, WIN_W, WIN_H));
      windows.push([x, y]);
    }
  }
  return { shape: s, windows };
}

/** Переплёты окна: стойка и две перекладины (в координатах фасада, z — толщина). */
function mullions(windows: [number, number][], z: number, skip: number): Xform[] {
  return windows
    .filter((_, k) => rand(k + skip) > 0.35) // часть рам выбита
    .flatMap(([x, y]): Xform[] => [
      { p: [x + WIN_W / 2, y + WIN_H / 2, z], s: [0.006, WIN_H, 0.008] },
      { p: [x + WIN_W / 2, y + WIN_H * 0.62, z], s: [WIN_W, 0.006, 0.008] },
    ]);
}

const WALL = 0.05;

/** Мельница (по образу мельницы Гергардта): кирпичные фасады, перекрытия, обрушенный угол. */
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
    // Обломки у обрушенного угла: мелкие плиты и кирпичи
    const debris: Xform[] = Array.from({ length: 46 }, (_, k) => {
      const a = rand(k * 3) * Math.PI;
      const d = 0.1 + rand(k * 3 + 1) * 0.5;
      const sz = 0.02 + rand(k * 3 + 2) * 0.06;
      return {
        p: [W / 2 + Math.cos(a) * d * 0.6, sz / 2, Math.sin(a) * d - 0.1],
        r: [rand(k + 7) * 2, rand(k + 9) * 3, rand(k + 11)],
        s: [sz * 1.6, sz * 0.7, sz],
      };
    });
    return { front, back, gable, broken, frames, debris };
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
    // Треугольные проёмы между стойками и раскосами
    const p = new Path();
    const a: Pt = [x0 + inset * 2, inset];
    const b: Pt = [x1 - inset * 2, inset];
    const top = k < panels / 2 ? x1 - inset * 2 : x0 + inset * 2;
    const c: Pt = [top, Math.max(inset * 2, yAt(top) - inset * 2.5)];
    p.moveTo(...a);
    p.lineTo(...b);
    p.lineTo(...c);
    p.closePath();
    s.holes.push(p);
  }
  return s;
}

/** Корпус цеха: продольные стены с окнами, ряд ферм, кровля уцелела лишь на части пролёта. */
function Workshop({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m } = useKit();
  const L = 2.2;
  const B = 0.8;
  const H = 0.42;
  const parts = useMemo(
    () => ({
      left: facade(
        L,
        [
          [L, 0.22],
          [1.7, 0.3],
          [1.5, H],
          [0, H],
        ],
        1,
        11,
      ),
      right: facade(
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
      ),
      truss: trussShape(B, 0.22),
    }),
    [],
  );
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
      {/* Уцелевшие скаты кровли над первыми пролётами */}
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
      {/* Рухнувший пролёт */}
      <mesh {...S} material={m.concrete} position={[0.45, 0.12, 0.05]} rotation={[0.3, 0, 0.35]}>
        <boxGeometry args={[0.5, 0.015, 0.4]} />
      </mesh>
    </group>
  );
}

/** Портальный кран на набережной. */
function PortalCrane({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m } = useKit();
  return (
    <group position={at} rotation-y={yaw} scale={scale}>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} {...S} material={m.patina} position={[sx * 0.1, 0.17, sz * 0.1]}>
            <boxGeometry args={[0.018, 0.34, 0.018]} />
          </mesh>
        )),
      )}
      <mesh {...S} material={m.patina} position-y={0.36}>
        <boxGeometry args={[0.26, 0.035, 0.26]} />
      </mesh>
      <mesh {...S} material={m.patina} position-y={0.52}>
        <boxGeometry args={[0.05, 0.28, 0.05]} />
      </mesh>
      <mesh {...S} material={m.deep} position={[-0.02, 0.68, 0]}>
        <boxGeometry args={[0.13, 0.09, 0.09]} />
      </mesh>
      <mesh {...S} material={m.patina} position={[0.33, 0.8, 0]} rotation-z={0.42}>
        <boxGeometry args={[0.72, 0.018, 0.018]} />
      </mesh>
      <mesh {...S} material={m.patina} position={[-0.16, 0.7, 0]}>
        <boxGeometry args={[0.2, 0.02, 0.05]} />
      </mesh>
      <mesh material={m.patina} position={[0.65, 0.73, 0]}>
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
    [bx + nx * width * 1.5, by + ny * width * 1.5],
    [tx, ty],
    [bx - nx * width * 1.5, by - ny * width * 1.5],
  ];
  return polygon([...left, ...head, ...right.reverse()]);
}

export function StalingradStage() {
  const { m } = useKit();
  const bank = (x: number, z: number) => stalingradGround(x, z) - 0.02;
  // Плоскость y = −z: после поворота −90° по X ось y контура смотрит в −z
  const arrows = useMemo(
    () => [
      pincerShape([-6.2, -0.4], [-5.6, 3.8], [-0.5, 3.6], 0.2),
      pincerShape([6.2, -0.4], [5.6, 3.8], [0.5, 3.6], 0.2),
    ],
    [],
  );
  return (
    <group>
      <Ground height={stalingradGround} size={SIZE_16x13} segments={SEG_MID} material={m.terrain} />
      <Water />
      <Mill at={[-0.9, bank(-0.9, -0.2), -0.2]} yaw={0.12} scale={2} />
      <Workshop at={[2.4, bank(2.4, -1), -1]} yaw={-0.35} scale={1.5} />
      <PortalCrane at={[-2.4, bank(-2.4, 1.5), 1.5]} yaw={-Math.PI / 2} scale={1.4} />
      <PortalCrane at={[0.9, bank(0.9, 1.55), 1.55]} yaw={-Math.PI / 2 - 0.15} scale={1.4} />
      {/* Две встречные стрелы охвата — условный знак, у самой земли */}
      {arrows.map((shape, k) => (
        <mesh key={k} material={m.tactical} rotation-x={-Math.PI / 2} position-y={0.7}>
          <extrudeGeometry args={[shape, { depth: 0.025, bevelEnabled: false }]} />
        </mesh>
      ))}
    </group>
  );
}

// ── Курск, 1943: эшелонированные траншеи, капониры, танки на рубеже атаки ──────────────

/** Танк (длина ≈ 0,63 со стволом при scale 1): ленты, катки, корпус, башня, длинная пушка. */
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
      <mesh {...S} geometry={g.hatch} material={m.patina} position={[-0.05, 0.215, 0.025]} />
      <mesh {...S} material={m.bronze} position={[0.075, 0.18, 0]}>
        <boxGeometry args={[0.04, 0.045, 0.06]} />
      </mesh>
      <mesh {...S} geometry={g.barrel} material={m.bronze} position={[0.25, 0.183, 0]} />
      <mesh {...S} geometry={g.muzzle} material={m.bronze} position={[0.41, 0.183, 0]} />
    </group>
  );
}

/** Капонир: П-образный земляной вал, открытый к тылу. */
function Caponier({ at, yaw }: { at: Vec3; yaw: number }) {
  const { m } = useKit();
  return (
    <group position={at} rotation-y={yaw}>
      <mesh {...S} material={m.terrain} position={[0.42, 0.06, 0]} rotation-z={0.5}>
        <boxGeometry args={[0.24, 0.16, 0.62]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          {...S}
          material={m.terrain}
          position={[0.02, 0.05, s * 0.32]}
          rotation-x={s * 0.5}
        >
          <boxGeometry args={[0.78, 0.13, 0.2]} />
        </mesh>
      ))}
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

export function KurskStage() {
  const { m } = useKit();
  const y = (x: number, z: number) => kurskGround(x, z) - 0.01;
  return (
    <group>
      <Ground height={kurskGround} size={SIZE_16x13} segments={SEG_KURSK} material={m.terrain} />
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

// ── Нормандия, 1944: уступ над пляжем, казематы, заграждения, катера, аэростаты ─────────

/** Каземат с узкой амбразурой, вписанный в кромку уступа (лицом к морю). */
function Bunker({ at, scale }: { at: Vec3; scale: number }) {
  const { m, g } = useKit();
  return (
    <group position={at} rotation-y={-Math.PI / 2} scale={scale}>
      <mesh {...S} geometry={g.bunker} material={m.concrete} />
      <mesh material={m.hole} position={[0.176, 0.105, 0]}>
        <boxGeometry args={[0.02, 0.018, 0.17]} />
      </mesh>
    </group>
  );
}

/** Десантный катер LCVP: корпус, борта, рубка, откинутая аппарель. */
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
      <mesh {...S} material={m.bronze} position={[0.21, 0.03, 0]} rotation-z={-0.9}>
        <boxGeometry args={[0.014, 0.11, 0.13]} />
      </mesh>
      <mesh {...S} material={m.bronze} position={[-0.15, 0.1, 0]}>
        <boxGeometry args={[0.06, 0.05, 0.12]} />
      </mesh>
      <mesh material={m.deep} position={[0, 0.052, 0]}>
        <boxGeometry args={[0.3, 0.004, 0.115]} />
      </mesh>
      <Wake at={[-0.18, 0, 0]} length={0.6} />
    </group>
  );
}

/** Аэростат заграждения высоко в дымке: полупрозрачный силуэт с тросом. */
function Balloon({ at, yaw, scale }: { at: Vec3; yaw: number; scale: number }) {
  const { m, g } = useKit();
  const h = at[1] - WATER_Y;
  return (
    <group position={at}>
      <group rotation-y={yaw} scale={scale}>
        <mesh geometry={g.balloon} material={m.haze} position-x={0.15} />
        <mesh geometry={g.fin} material={m.haze} position={[-0.13, 0.055, 0]} />
        <mesh geometry={g.fin} material={m.haze} position={[-0.13, -0.05, 0.045]} rotation-x={-1} />
        <mesh geometry={g.fin} material={m.haze} position={[-0.13, -0.05, -0.045]} rotation-x={1} />
      </group>
      <mesh material={m.haze} position-y={-h / 2}>
        <cylinderGeometry args={[0.004, 0.004, h, 4]} />
      </mesh>
    </group>
  );
}

const NORMANDY_HEDGEHOGS: [number, number, number][] = Array.from({ length: 14 }, (_, k) => [
  -4.4 + k * 0.68 + (rand(k) - 0.5) * 0.3,
  0.35 + rand(k + 20) * 0.9,
  rand(k + 40) * 3,
]);

export function NormandyStage() {
  const { m, g } = useKit();
  const surf = useMemo(
    () =>
      [1.15, 1.45, 1.85].flatMap((z, row) =>
        Array.from({ length: 7 }, (_, k): Xform => {
          const x = -6 + k * 2 + row * 0.6;
          return {
            p: [x, WATER_Y + 0.006, z + 0.08 * Math.sin(x * 0.9 + row)],
            r: [0, 0.05 * Math.sin(k + row), 0],
            s: [1.6, 0.004, 0.035 - row * 0.008],
          };
        }),
      ),
    [],
  );
  const edgeY = (x: number) => normandyGround(x, CLIFF_Z - 0.3);
  return (
    <group>
      <Ground
        height={normandyGround}
        size={SIZE_16x14}
        segments={SEG_NORMANDY}
        material={m.terrain}
      />
      <Water />
      <Bunker at={[-1.7, edgeY(-1.7) - 0.42, CLIFF_Z - 0.3]} scale={2.2} />
      <Bunker at={[1.9, edgeY(1.9) - 0.42, CLIFF_Z - 0.35]} scale={2.2} />
      {NORMANDY_HEDGEHOGS.map(([x, z, yaw]) => (
        <Hedgehog key={x} at={[x, normandyGround(x, z) - 0.01, z]} yaw={yaw} scale={0.7} />
      ))}
      <Instances geometry={g.box} material={m.foam} items={surf} shadows={false} />
      {(
        [
          [-2.4, 2.6],
          [0.2, 3.1],
          [2.7, 2.5],
        ] as const
      ).map(([x, z]) => (
        <Lcvp key={x} at={[x, 0, z]} yaw={Math.PI / 2 + x * 0.03} scale={2} />
      ))}
      {(
        [
          [0.4, 3.1, 0.9],
          [2.8, 3.3, 1.4],
          [5, 3, 0.4],
        ] as const
      ).map(([x, y, z]) => (
        <Balloon key={x} at={[x, y, z]} yaw={0.4 + x * 0.1} scale={3} />
      ))}
    </group>
  );
}
