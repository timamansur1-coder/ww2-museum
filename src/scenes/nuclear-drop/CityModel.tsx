import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  type InstancedMesh,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';
import {
  bridges,
  BAY_Z,
  cityHouses,
  DOME,
  type DropState,
  embankments,
  type House,
  pairs,
  PARKS,
  RIVERS,
  seeded,
  type Settle,
  settleAt,
  settleOf,
  T_BRIDGE,
  TABLE,
} from './drop3d';

/**
 * Архитектурный макет города в дельте реки (Этап 5.6): малоэтажные кварталы с двускатными
 * и вальмовыми крышами, каменные набережные, мосты, Т-образный мост через развилку, здание
 * с куполом на берегу, парковые террасы на островах. После прохода ударной волны часть
 * малоэтажных домов вокруг эпицентра плавно оседает и теряет ровный строй (settleOf, settleAt);
 * каменные здания и здание с куполом стоят. Прокрутка назад возвращает целый город.
 * Условная схема: план, масштаб и детали — обобщённые, не реконструкция.
 */

export const C = {
  black: '#0a0a09',
  graphite: '#2a2824',
  ground: '#37332c',
  bronze: '#c8b896',
  ivory: '#efe8d8',
  sea: '#12304d',
  stone: '#7a7466',
  steel: '#8a8372',
  park: '#3a4633',
  tree: '#2c3a28',
  copper: '#5f7a69',
  stucco: '#d6ccb8',
};

// ── Процедурные текстуры (offscreen canvas): черепица, фасады, рябь воды ─────────────────

function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const t = new CanvasTexture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping;
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
}

/** Тёмно-серая черепица кавара: желобки по скату и ряды внахлёст */
const kawara = () =>
  canvasTexture(128, (ctx) => {
    ctx.fillStyle = '#3a3b3d';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 16) {
      const g = ctx.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, '#2a2b2d');
      g.addColorStop(0.5, '#56585b');
      g.addColorStop(1, '#2a2b2d');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 16, 128);
    }
    ctx.fillStyle = 'rgba(15,15,16,0.55)';
    for (let y = 0; y < 128; y += 16) ctx.fillRect(0, y, 128, 3);
  });

/** Фасад деревянного дома: штукатурка, тёмный каркас, решётчатые окна, цоколь */
const timberFacade = () =>
  canvasTexture(128, (ctx) => {
    ctx.fillStyle = '#c4b89f';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#4a3d30';
    for (let x = 0; x <= 128; x += 32) ctx.fillRect(x - 3, 0, 6, 128);
    ctx.fillRect(0, 58, 128, 6);
    ctx.fillRect(0, 108, 128, 20); // цоколь
    ctx.strokeStyle = '#5b4c3c';
    ctx.lineWidth = 2;
    for (let x = 8; x < 128; x += 32) {
      ctx.fillStyle = '#7d7466';
      ctx.fillRect(x, 20, 16, 26);
      for (let k = 0; k < 4; k++) ctx.strokeRect(x + k * 4, 20, 4, 26);
    }
  });

/** Каменный фасад здания центра: штукатурка и ряды окон */
const stoneFacade = () =>
  canvasTexture(128, (ctx) => {
    ctx.fillStyle = '#cfc6b4';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#5f5a52';
    for (let y = 12; y < 128; y += 32) for (let x = 8; x < 128; x += 20) ctx.fillRect(x, y, 9, 16);
  });

/** Нормали мягкой ряби на воде (как в сценах 5.5): сумма синусов → наклоны → RGB */
const waterNormals = () =>
  canvasTexture(
    128,
    (ctx) => {
      const img = ctx.createImageData(128, 128);
      const k = (Math.PI * 2) / 128;
      for (let y = 0; y < 128; y++)
        for (let x = 0; x < 128; x++) {
          const dx = Math.cos(x * k * 3 + y * k) * 0.6 + Math.cos((x - y) * k * 5) * 0.3;
          const dy = Math.cos(y * k * 4) * 0.5 + Math.cos((x + y) * k * 2) * 0.3;
          const n = Math.hypot(dx, dy, 4);
          const i = (y * 128 + x) * 4;
          img.data[i] = ((-dx / n) * 0.5 + 0.5) * 255;
          img.data[i + 1] = ((-dy / n) * 0.5 + 0.5) * 255;
          img.data[i + 2] = ((4 / n) * 0.5 + 0.5) * 255;
          img.data[i + 3] = 255;
        }
      ctx.putImageData(img, 0, 0);
    },
    false,
  );

/** Двускатная крыша: призма на квадрате 1×1, высота 1, конёк вдоль x */
function gableGeometry() {
  const A = [-0.5, 0, -0.5];
  const B = [0.5, 0, -0.5];
  const Cc = [0.5, 0, 0.5];
  const D = [-0.5, 0, 0.5];
  const E = [-0.5, 1, 0];
  const F = [0.5, 1, 0];
  // Скаты (по два треугольника) и фронтоны
  const tris = [A, E, F, A, F, B, D, Cc, F, D, F, E, A, D, E, B, F, Cc];
  const uv = [
    0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0.5, 1, 0,
    0, 0.5, 1, 1, 0,
  ];
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(tris.flat(), 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Вальмовая крыша: четырёхскатная пирамида на квадрате 1×1, высота 1 */
function hipGeometry() {
  const g = new ConeGeometry(Math.SQRT1_2, 1, 4, 1, true);
  g.rotateY(Math.PI / 4);
  g.translate(0, 0.5, 0);
  return g;
}

/** Расставляет экземпляры по матрицам один раз — до первого кадра (тени считаются один раз) */
function useInstances(
  ref: React.RefObject<InstancedMesh | null>,
  count: number,
  place: (o: Object3D, i: number, color: Color) => void,
) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    const color = new Color();
    for (let i = 0; i < count; i++) {
      o.position.set(0, 0, 0);
      o.rotation.set(0, 0, 0);
      o.scale.set(1, 1, 1);
      color.set('#ffffff');
      place(o, i, color);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [ref, count, place]);
}

const HOUSES = cityHouses();
const TIMBER = HOUSES.filter((h) => h.kind !== 'flat');
const STONE = HOUSES.filter((h) => h.kind === 'flat');
const GABLE = HOUSES.filter((h) => h.kind === 'gable');
const HIP = HOUSES.filter((h) => h.kind === 'hip');
const EMBANKMENTS = embankments();
const BRIDGES = bridges();
const SEGMENTS = RIVERS.flatMap((r) =>
  pairs(r.path).map(([a, b]) => ({
    x: (a[0] + b[0]) / 2,
    z: (a[1] + b[1]) / 2,
    // Чуть длиннее отрезка: стыки рукавов без щелей
    length: Math.hypot(b[0] - a[0], b[1] - a[1]) + r.width,
    width: r.width,
    angle: -Math.atan2(b[1] - a[1], b[0] - a[0]),
  })),
);

const tint = seeded(7);
const WALL_TINT = HOUSES.map(() => 0.82 + tint() * 0.18);
const ROOF_TINT = HOUSES.map(() => 0.75 + tint() * 0.3);

/** Стены дома; k — доля оседания 0…1: стены ниже, дом наклонён и сдвинут с места */
function poseWall(o: Object3D, h: House, s: Settle | null, k: number) {
  const hh = h.h * (1 - (s?.sink ?? 0) * k);
  o.position.set(h.x + (s?.shift[0] ?? 0) * k, hh / 2, h.z + (s?.shift[1] ?? 0) * k);
  o.rotation.set((s?.tilt[0] ?? 0) * k, 0, (s?.tilt[1] ?? 0) * k);
  o.scale.set(h.w, hh, h.d);
}
/** Крыша на тех же стенах: опускается с ними, наклоняется и чуть сплющивается */
function poseRoof(o: Object3D, h: House, s: Settle | null, k: number) {
  o.position.set(
    h.x + (s?.shift[0] ?? 0) * k,
    h.h * (1 - (s?.sink ?? 0) * k),
    h.z + (s?.shift[1] ?? 0) * k,
  );
  o.rotation.set((s?.tilt[0] ?? 0) * k, h.turn, (s?.tilt[1] ?? 0) * k);
  // Свес кровли; конёк — вдоль длинной стороны
  o.scale.set(
    Math.max(h.w, h.d) + 0.03,
    h.roof * (1 - 0.35 * (s ? k : 0)),
    Math.min(h.w, h.d) + 0.03,
  );
}
const wall = (list: readonly House[]) => (o: Object3D, i: number, c: Color) => {
  const h = list[i];
  if (!h) return;
  poseWall(o, h, null, 0);
  c.setScalar(WALL_TINT[i] ?? 1);
};
const roof = (list: readonly House[]) => (o: Object3D, i: number, c: Color) => {
  const h = list[i];
  if (!h) return;
  poseRoof(o, h, null, 0);
  c.setScalar(ROOF_TINT[i] ?? 1);
};

/** Дома списка, которые оседают: индекс экземпляра, дом, параметры оседания */
const settling = (list: readonly House[]) =>
  list.flatMap((h, i) => {
    const s = settleOf(h);
    return s ? [{ i, h, s }] : [];
  });
const SETTLE_SETS = {
  walls: settling(TIMBER),
  gable: settling(GABLE),
  hip: settling(HIP),
};

/**
 * Переставляет оседающие экземпляры по текущему состоянию. Матрица пишется, только когда
 * доля оседания изменилась: при неподвижной прокрутке работы нет.
 * shortcut: карта теней запекается один раз (autoUpdate=false), поэтому тени осевших домов
 * остаются от целых (разница ≤ 0,06 единицы); если станет заметно — перепекать по шагам settle.
 */
function useSettle(
  ref: React.RefObject<InstancedMesh | null>,
  list: readonly { i: number; h: House; s: Settle }[],
  pose: typeof poseWall,
  state: React.RefObject<DropState | null>,
) {
  const last = useMemo(() => new Float32Array(list.length), [list]);
  const o = useMemo(() => new Object3D(), []);
  useFrame(() => {
    const mesh = ref.current;
    const st = state.current;
    if (!mesh || !st) return;
    let dirty = false;
    list.forEach(({ i, h, s }, n) => {
      const k = settleAt(s.d, st);
      if (k === last[n]) return;
      last[n] = k;
      pose(o, h, s, k);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      dirty = true;
    });
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  });
}
const PLACE_TIMBER = wall(TIMBER);
const PLACE_STONE = wall(STONE);
const PLACE_GABLE = roof(GABLE);
const PLACE_HIP = roof(HIP);

/** Стены и крыши малоэтажных домов — по одному InstancedMesh на вид */
function Houses({
  tex,
  state,
}: {
  tex: Record<'kawara' | 'timber' | 'stone', Texture>;
  state: React.RefObject<DropState | null>;
}) {
  const walls = useRef<InstancedMesh>(null);
  const stone = useRef<InstancedMesh>(null);
  const gable = useRef<InstancedMesh>(null);
  const hip = useRef<InstancedMesh>(null);
  const gableGeo = useMemo(() => gableGeometry(), []);
  const hipGeo = useMemo(() => hipGeometry(), []);
  useEffect(
    () => () => {
      gableGeo.dispose();
      hipGeo.dispose();
    },
    [gableGeo, hipGeo],
  );
  useInstances(walls, TIMBER.length, PLACE_TIMBER);
  useInstances(stone, STONE.length, PLACE_STONE);
  useInstances(gable, GABLE.length, PLACE_GABLE);
  useInstances(hip, HIP.length, PLACE_HIP);
  useSettle(walls, SETTLE_SETS.walls, poseWall, state);
  useSettle(gable, SETTLE_SETS.gable, poseRoof, state);
  useSettle(hip, SETTLE_SETS.hip, poseRoof, state);
  return (
    <>
      <instancedMesh
        ref={walls}
        args={[undefined, undefined, TIMBER.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={tex.timber} roughness={0.85} metalness={0} />
      </instancedMesh>
      <instancedMesh
        ref={stone}
        args={[undefined, undefined, STONE.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={tex.stone} roughness={0.8} metalness={0} />
      </instancedMesh>
      <instancedMesh
        ref={gable}
        args={[gableGeo, undefined, GABLE.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={tex.kawara} roughness={0.55} metalness={0.15} />
      </instancedMesh>
      <instancedMesh ref={hip} args={[hipGeo, undefined, HIP.length]} castShadow receiveShadow>
        <meshStandardMaterial map={tex.kawara} roughness={0.55} metalness={0.15} />
      </instancedMesh>
    </>
  );
}

/** Каменные стенки набережных вдоль каждого берега */
function Embankments() {
  const ref = useRef<InstancedMesh>(null);
  const place = useMemo(
    () => (o: Object3D, i: number) => {
      const e = EMBANKMENTS[i];
      if (!e) return;
      o.position.set(e.x, 0.018, e.z);
      o.rotation.y = e.angle;
      o.scale.set(e.length, 0.036, 0.03);
    },
    [],
  );
  useInstances(ref, EMBANKMENTS.length, place);
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, EMBANKMENTS.length]}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={C.stone} roughness={0.9} />
    </instancedMesh>
  );
}

/** Мосты через рукава: настил на двух арках */
function Bridges() {
  const decks = useRef<InstancedMesh>(null);
  const arches = useRef<InstancedMesh>(null);
  const placeDeck = useMemo(
    () => (o: Object3D, i: number) => {
      const b = BRIDGES[i];
      if (!b) return;
      o.position.set(b.x, 0.04, b.z);
      o.rotation.y = b.angle;
      o.scale.set(b.length, 0.016, 0.06);
    },
    [],
  );
  const placeArch = useMemo(
    () => (o: Object3D, i: number) => {
      const b = BRIDGES[i >> 1];
      if (!b) return;
      const along = ((i & 1) * 2 - 1) * (b.length / 4);
      o.position.set(b.x + Math.cos(b.angle) * along, 0.0, b.z - Math.sin(b.angle) * along);
      o.rotation.y = b.angle;
      o.scale.setScalar(b.length / 4.4);
    },
    [],
  );
  useInstances(decks, BRIDGES.length, placeDeck);
  useInstances(arches, BRIDGES.length * 2, placeArch);
  return (
    <>
      <instancedMesh
        ref={decks}
        args={[undefined, undefined, BRIDGES.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={C.steel} roughness={0.5} metalness={0.5} />
      </instancedMesh>
      <instancedMesh ref={arches} args={[undefined, undefined, BRIDGES.length * 2]} castShadow>
        {/* Полукольцо в вертикальной плоскости вдоль моста */}
        <torusGeometry args={[0.36, 0.04, 6, 14, Math.PI]} />
        <meshStandardMaterial color={C.stone} roughness={0.8} />
      </instancedMesh>
    </>
  );
}

/** Т-образный мост через развилку: перекладина поперёк обеих проток, ножка — на мыс острова */
function TBridge() {
  const { z, west, east, stemX, stemZ } = T_BRIDGE;
  const len = east - west;
  const stem = stemZ - z;
  // Фермы: стойки и раскосы вдоль обеих сторон перекладины
  const posts = Array.from({ length: Math.round(len / 0.06) + 1 }, (_, i) => west + i * 0.06);
  return (
    <group>
      <mesh position={[(west + east) / 2, 0.05, z]} castShadow receiveShadow>
        <boxGeometry args={[len, 0.018, 0.085]} />
        <meshStandardMaterial color={C.steel} roughness={0.45} metalness={0.55} />
      </mesh>
      <mesh position={[stemX, 0.05, z + stem / 2]} castShadow receiveShadow>
        <boxGeometry args={[0.085, 0.018, stem]} />
        <meshStandardMaterial color={C.steel} roughness={0.45} metalness={0.55} />
      </mesh>
      {/* Арочные пролёты под перекладиной */}
      {[0.18, 0.4, 0.62, 0.84].map((t) => (
        <mesh key={t} position={[west + len * t, 0.0, z]} castShadow>
          <torusGeometry args={[0.1, 0.012, 6, 16, Math.PI]} />
          <meshStandardMaterial color={C.stone} roughness={0.8} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0.07, z + side * 0.04]}>
          <mesh position-x={(west + east) / 2}>
            <boxGeometry args={[len, 0.006, 0.006]} />
            <meshStandardMaterial color={C.steel} roughness={0.5} metalness={0.5} />
          </mesh>
          {posts.map((x, i) => (
            <group key={x} position-x={x}>
              <mesh>
                <boxGeometry args={[0.005, 0.03, 0.005]} />
                <meshStandardMaterial color={C.steel} roughness={0.5} metalness={0.5} />
              </mesh>
              {i < posts.length - 1 && (
                <mesh position-x={0.03} rotation-z={(i % 2 ? 1 : -1) * 0.78}>
                  <boxGeometry args={[0.042, 0.004, 0.004]} />
                  <meshStandardMaterial color={C.steel} roughness={0.5} metalness={0.5} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Здание с куполом на берегу (до взрыва — целое): трёхэтажные корпуса, пятиэтажная центральная
 * часть, овальный купол с рёбрами-рельефом на барабане, портик с колоннами к реке (на запад).
 */
function DomeHall({ facade }: { facade: Texture }) {
  const stucco = <meshStandardMaterial map={facade} roughness={0.75} />;
  return (
    <group position={[DOME[0], 0, DOME[1]]} rotation-y={0.12} scale={1.6}>
      <mesh position={[0.03, 0.055, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.3, 0.11, 0.24]} />
        {stucco}
      </mesh>
      <mesh position={[-0.02, 0.085, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 0.17, 0.12]} />
        {stucco}
      </mesh>
      <mesh position={[-0.02, 0.19, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.058, 0.04, 24]} />
        {stucco}
      </mesh>
      <group position={[-0.02, 0.21, 0]} scale={[1, 1.35, 0.85]}>
        <mesh castShadow>
          <sphereGeometry args={[0.055, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={C.copper} roughness={0.45} metalness={0.6} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} rotation-y={(i * Math.PI) / 8}>
            <torusGeometry args={[0.0555, 0.0025, 4, 24, Math.PI]} />
            <meshStandardMaterial color={C.bronze} roughness={0.4} metalness={0.7} />
          </mesh>
        ))}
      </group>
      {/* Портик: колонны и фронтон на западном фасаде */}
      <group position={[-0.165, 0, 0]}>
        {[-0.045, -0.015, 0.015, 0.045].map((z) => (
          <mesh key={z} position={[0, 0.04, z]} castShadow>
            <cylinderGeometry args={[0.006, 0.006, 0.08, 10]} />
            <meshStandardMaterial color={C.stucco} roughness={0.7} />
          </mesh>
        ))}
        <mesh position-y={0.085} castShadow>
          <boxGeometry args={[0.03, 0.01, 0.12]} />
          <meshStandardMaterial color={C.stucco} roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}

/** Парковые террасы на островах: два уступа и деревья */
function Parks() {
  const trees = useRef<InstancedMesh>(null);
  const spots = useMemo(() => {
    const rnd = seeded(31);
    return PARKS.flatMap((p) =>
      Array.from({ length: 14 }, () => {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * p.r * 0.85;
        return [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 0.05 + rnd() * 0.04] as const;
      }),
    );
  }, []);
  const place = useMemo(
    () => (o: Object3D, i: number) => {
      const s = spots[i];
      if (!s) return;
      o.position.set(s[0], 0.025 + s[2] / 2, s[1]);
      o.scale.set(0.05, s[2], 0.05);
    },
    [spots],
  );
  useInstances(trees, spots.length, place);
  return (
    <>
      {PARKS.map((p) => (
        <group key={p.x} position={[p.x, 0, p.z]}>
          <mesh position-y={0.006} receiveShadow>
            <cylinderGeometry args={[p.r, p.r, 0.012, 40]} />
            <meshStandardMaterial color={C.park} roughness={0.95} />
          </mesh>
          <mesh position-y={0.018} receiveShadow castShadow>
            <cylinderGeometry args={[p.r * 0.55, p.r * 0.55, 0.012, 32]} />
            <meshStandardMaterial color={C.park} roughness={0.95} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={trees} args={[undefined, undefined, spots.length]} castShadow>
        <coneGeometry args={[1, 1, 7]} />
        <meshStandardMaterial color={C.tree} roughness={0.9} />
      </instancedMesh>
    </>
  );
}

export function CityModel({ state }: { state: React.RefObject<DropState | null> }) {
  const tex = useMemo(
    () => ({
      kawara: kawara(),
      timber: timberFacade(),
      stone: stoneFacade(),
      water: waterNormals(),
    }),
    [],
  );
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex]);
  const water = (
    <meshPhysicalMaterial
      color={C.sea}
      roughness={0.3}
      metalness={0}
      specularIntensity={0.04}
      envMapIntensity={0.5}
      normalMap={tex.water}
      normalScale={[0.3, 0.3]}
    />
  );
  return (
    <group>
      {/* Стол макета в бронзовой раме и земля города */}
      <mesh position-y={-0.32} receiveShadow>
        <boxGeometry args={[TABLE[0] * 2 + 0.4, 0.5, TABLE[1] * 2 + 0.4]} />
        <meshStandardMaterial color={C.bronze} roughness={0.38} metalness={0.55} />
      </mesh>
      <mesh position-y={-0.1} receiveShadow>
        <boxGeometry args={[TABLE[0] * 2, 0.2, TABLE[1] * 2]} />
        <meshStandardMaterial color={C.ground} roughness={0.95} metalness={0} />
      </mesh>
      {/* Залив на юге */}
      <mesh position={[0, 0.004, (BAY_Z + TABLE[1]) / 2]} receiveShadow>
        <boxGeometry args={[TABLE[0] * 2, 0.01, TABLE[1] - BAY_Z]} />
        {water}
      </mesh>
      {SEGMENTS.map((s, i) => (
        <mesh key={i} position={[s.x, 0.005, s.z]} rotation-y={s.angle} receiveShadow>
          <boxGeometry args={[s.length, 0.012, s.width]} />
          {water}
        </mesh>
      ))}
      <Embankments />
      <Bridges />
      <TBridge />
      <Houses tex={tex} state={state} />
      <DomeHall facade={tex.stone} />
      <Parks />
    </group>
  );
}
