import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ExtrudeGeometry,
  type FogExp2,
  type Group,
  MathUtils,
  PMREMGenerator,
  Shape,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { cameraAt, clipRing, MAP_WINDOW, project, SINK, stageRise } from './diorama';
import {
  KitProvider,
  KurskStage,
  MidwayStage,
  MoscowStage,
  NormandyStage,
  PALETTE,
  rand,
  StalingradStage,
  useKit,
  Water,
} from './DioramaModels';
import styles from './DecisiveBattlesScene.module.css';
import { DECISIVE_BATTLES_ID } from './timeline';

/**
 * Ленивый модуль 3D-экспозиции «Пять решающих кампаний» (Этап 5.5): единственное место
 * (вместе с DioramaModels), где импортируются three и @react-three/fiber.
 * Общий план — рельефная карта мира с пятью кликабельными стрелками-табличками; дальше по прокрутке на подиум
 * по очереди поднимаются пять отдельных диорам. Свет низкий боковой, с контровым, в дымке.
 */

/** Прогресс сцены (0…1) — тот же, что ведёт подписи; до создания таймлайна — 0. */
const progress = () => ScrollTrigger.getById(DECISIVE_BATTLES_ID)?.animation?.progress() ?? 0;

/** Курсор в долях экрана (-1…1). Слушаем window: поверх холста лежат подписи. */
function usePointer() {
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);
  return pointer;
}

// ── Общий план: карта-макет ──────────────────────────────────────────────────────────────

type Ring = [number, number][];
interface LandJson {
  features: { geometry: { type: string; coordinates: unknown } }[];
}

/** Суша из Natural Earth 1:110 млн (та же подложка, что на /map) → выдавленный рельеф. */
function buildLand(json: LandJson) {
  const { west, east, south, north } = MAP_WINDOW;
  const shapes: Shape[] = [];
  for (const f of json.features) {
    const polys = (
      f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
    ) as Ring[][];
    for (const poly of polys) {
      const outer = poly[0];
      if (!outer) continue;
      // Кольцо за антимеридианом (Чукотка, Алеуты) — продолжение России к востоку от 180°
      const shift = Math.max(...outer.map((p) => p[0])) < -150 ? 360 : 0;
      const clipped = clipRing(
        outer.map(([lon, lat]) => [lon + shift, lat]),
        west,
        east,
        south,
        north,
      );
      if (clipped.length < 3) continue;
      // После отсечения долготы уже в окне карты: project их не переносит
      const pts = clipped.map(([lon, lat]) => project(lon, lat));
      const s = new Shape();
      pts.forEach(([x, z], i) => (i === 0 ? s.moveTo(x, -z) : s.lineTo(x, -z)));
      shapes.push(s);
    }
  }
  const g = new ExtrudeGeometry(shapes, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.02,
    bevelSegments: 2,
  });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Градусная сетка 10° — тонкие линии слоновой кости. */
function useGraticule() {
  const geometry = useMemo(() => {
    const { west, east, south, north } = MAP_WINDOW;
    const pts: number[] = [];
    const add = (a: [number, number], b: [number, number]) =>
      pts.push(a[0], 0.03, a[1], b[0], 0.03, b[1]);
    for (let lon = -170; lon <= 190; lon += 10) add(project(lon, south), project(lon, north));
    for (let lat = -50; lat <= 80; lat += 10) add(project(west, lat), project(east, lat));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

/** Табличка над стрелкой: тёмная плашка с тонкой бронзовой рамкой, текст слоновой кости. */
function useLabelTexture(text: string) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = '600 44px "IBM Plex Mono", ui-monospace, monospace';
    const pad = 28;
    let w = 600;
    if (ctx) {
      ctx.font = font;
      w = Math.ceil(ctx.measureText(text).width) + pad * 2;
    }
    canvas.width = w;
    canvas.height = 88;
    if (ctx) {
      ctx.fillStyle = 'rgba(14,14,13,0.86)';
      ctx.fillRect(0, 0, w, 88);
      ctx.strokeStyle = PALETTE.bronze;
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, w - 3, 85);
      ctx.font = font;
      ctx.fillStyle = PALETTE.ivory;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, pad, 46);
    }
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [text]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

export interface MapMarker {
  /** Подпись таблички, например «МОСКВА · 1941» */
  label: string;
  /** [долгота, широта] из реестра событий */
  at: [number, number];
}

/**
 * Высота стрелки и сторона таблички для каждой кампании: Москва, Курск и Сталинград на
 * карте почти в одной точке — таблички разнесены по высоте и в стороны, чтобы не перекрываться.
 */
const MARKER_LAYOUT: { height: number; anchor: number }[] = [
  { height: 1.45, anchor: 0.5 }, // Москва
  { height: 0.75, anchor: 1 }, // Мидуэй — табличка влево, не за край кадра
  { height: 0.8, anchor: 0 }, // Сталинград — табличка вправо
  { height: 0.32, anchor: 1 }, // Курск — табличка влево
  { height: 1.05, anchor: 0.5 }, // Нормандия
];

const LABEL_H = 0.26;
const HOVER = '#f0b86a';

/** Карта на подиуме: кликать по стрелкам можно, только пока она поднята. */
const mapLive = () => (stageRise(progress())[0] ?? 0) > 0.9;

/** 3D-стрелка над местом кампании: бронзовый шток, наконечник вниз, табличка; клик — переход. */
function Marker({
  marker,
  index,
  labelScale,
  onSelect,
}: {
  marker: MapMarker;
  index: number;
  labelScale: number;
  onSelect: (i: number) => void;
}) {
  const [hover, setHover] = useState(false);
  const label = useLabelTexture(marker.label);
  const layout = MARKER_LAYOUT[index] ?? { height: 0.8, anchor: 0.5 };
  // Таблички крупнее — и штоки длиннее, чтобы разнос по высоте сохранился
  const height = layout.height * labelScale;
  const { anchor } = layout;
  const [x, z] = project(marker.at[0], marker.at[1]);
  const h = LABEL_H * labelScale;
  const w = (h * label.image.width) / label.image.height;
  const color = hover ? HOVER : PALETTE.bronze;
  const leave = () => {
    setHover(false);
    document.body.style.cursor = '';
  };
  useEffect(() => () => void (document.body.style.cursor = ''), []);
  return (
    <group
      position={[x, 0.09, z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (!mapLive()) return;
        setHover(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={leave}
      onClick={(e) => {
        e.stopPropagation();
        if (!mapLive()) return;
        leave();
        onSelect(index);
      }}
    >
      <mesh position-y={0.07} rotation-x={Math.PI} castShadow>
        <coneGeometry args={[0.05, 0.14, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={PALETTE.amber}
          emissiveIntensity={hover ? 0.9 : 0.35}
          metalness={0.55}
          roughness={0.35}
        />
      </mesh>
      <mesh position-y={(0.14 + height) / 2} castShadow>
        <cylinderGeometry args={[0.008, 0.008, height - 0.14, 6]} />
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.38} />
      </mesh>
      <sprite position-y={height + h * 0.55} scale={[w, h, 1]} center={[anchor, 0.5]}>
        <spriteMaterial map={label} color={hover ? HOVER : '#ffffff'} toneMapped={false} />
      </sprite>
      {/* Невидимая зона клика вокруг штока: в стрелку легко попасть и пальцем */}
      <mesh position-y={height / 2}>
        <cylinderGeometry args={[0.12, 0.12, height, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

const LAND_URL = `${import.meta.env.BASE_URL}map/ne_110m_land.geojson`;

// Охват карты в координатах сцены: океан и бронзовая рама по нему
const [MAP_X0, MAP_Z0] = project(MAP_WINDOW.west, MAP_WINDOW.north);
const [MAP_X1, MAP_Z1] = project(MAP_WINDOW.east, MAP_WINDOW.south);
const MAP_SEA: [number, number] = [MAP_X1 - MAP_X0, MAP_Z1 - MAP_Z0];

function OverviewMap({
  markers,
  narrow,
  onSelect,
}: {
  markers: readonly (MapMarker | null)[];
  narrow: boolean;
  onSelect: (i: number) => void;
}) {
  const { m } = useKit();
  const [land, setLand] = useState<ExtrudeGeometry | null>(null);
  const graticule = useGraticule();
  useEffect(() => {
    const abort = new AbortController();
    let built: ExtrudeGeometry | null = null;
    fetch(LAND_URL, { signal: abort.signal })
      .then((r) => (r.ok ? (r.json() as Promise<LandJson>) : null))
      .then((json) => {
        if (!json) return;
        built = buildLand(json);
        setLand(built);
      })
      // Без подложки остаются стрелки на плите: сбой загрузки не ошибка экспозиции
      .catch(() => undefined);
    return () => {
      abort.abort();
      built?.dispose();
    };
  }, []);
  // На узком экране карта целиком помещается только уменьшенной; таблички — крупнее
  return (
    <group scale={narrow ? 0.5 : 1}>
      <mesh material={m.patina} position-y={-0.02} receiveShadow>
        <boxGeometry args={[MAP_SEA[0] + 0.36, 0.06, MAP_SEA[1] + 0.36]} />
      </mesh>
      <Water size={MAP_SEA} />
      {land && <mesh geometry={land} material={m.land} castShadow receiveShadow />}
      <lineSegments geometry={graticule}>
        <lineBasicMaterial color={PALETTE.ivory} transparent opacity={0.1} />
      </lineSegments>
      {markers.map(
        (mk, i) =>
          mk && (
            <Marker
              key={i}
              marker={mk}
              index={i}
              labelScale={narrow ? 2.6 : 1}
              onSelect={onSelect}
            />
          ),
      )}
    </group>
  );
}

// ── Подиум: сцены поднимаются и опускаются по очереди ───────────────────────────────────

/** Сцена на подиуме: под столом не рисуется, при смене уходит вниз сквозь плоскость стола. */
function Stage({ index, children }: { index: number; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const r = stageRise(progress())[index] ?? 0;
    g.visible = r > 0.001;
    g.position.y = -SINK * (1 - r);
  });
  return <group ref={ref}>{children}</group>;
}

/** Плоскость стола: графитовая плита, в которую уходят сцены; края тонут в дымке. */
function Table() {
  return (
    // Без карт и отражений: большая плоскость под скользящим углом иначе даёт белёсый блик
    <mesh rotation-x={-Math.PI / 2} position-y={-0.04} receiveShadow>
      <planeGeometry args={[90, 90]} />
      <meshStandardMaterial color={PALETTE.graphiteDeep} roughness={1} envMapIntensity={0} />
    </mesh>
  );
}

/** Мягкие отражения для металла и воды: RoomEnvironment через PMREM (есть в пакете three). */
function Reflections() {
  const gl = useThree((s) => s.gl);
  const target = useMemo(() => {
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const rt = pmrem.fromScene(room, 0.04);
    room.dispose();
    pmrem.dispose();
    return rt;
  }, [gl]);
  useEffect(() => () => target.dispose(), [target]);
  return <primitive object={target.texture} attach="environment" />;
}

// Детерминированное поле пылинок: медленный дрейф и мягкий параллакс от курсора
function Dust({ count }: { count: number }) {
  const pointer = usePointer();
  const group = useRef<Group>(null);
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (rand(i * 3) - 0.5) * 20;
      p[i * 3 + 1] = 0.2 + rand(i * 3 + 1) * 6;
      p[i * 3 + 2] = (rand(i * 3 + 2) - 0.5) * 16;
    }
    g.setAttribute('position', new BufferAttribute(p, 3));
    return g;
  }, [count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    g.rotation.y += delta * 0.008;
    g.position.y = Math.sin(state.clock.elapsedTime * 0.2) * 0.25;
    g.position.x = MathUtils.damp(g.position.x, pointer.current.x * 0.6, 2, delta);
  });
  return (
    <group ref={group}>
      <points geometry={geometry}>
        <pointsMaterial
          color={PALETTE.amber}
          size={0.03}
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
    </group>
  );
}

/**
 * Камера по прогрессу: медленный наезд и облёт внутри окна, лёгкий сдвиг от курсора.
 * Макет уходит из-под подписей (на широком экране — вправо, на узком — вниз); общий план
 * карты сдвинут меньше, чтобы карта мира поместилась целиком. Дымка на карте реже.
 */
function Rig() {
  const pointer = usePointer();
  const look = useRef(new Vector3());
  const goal = useRef(new Vector3());
  const offset = useRef<number | null>(null);
  const camera = useThree((s) => s.camera);
  useEffect(() => () => camera.clearViewOffset(), [camera]);
  useFrame((state, delta) => {
    const { pos, target, stage } = cameraAt(progress());
    const { width: w, height: h } = state.size;
    const wide = w >= 900;
    const want = stage === 0 ? (wide ? 0.05 : 0.12) : wide ? 0.17 : 0.24;
    offset.current =
      offset.current === null ? want : MathUtils.damp(offset.current, want, 3, delta);
    if (wide) state.camera.setViewOffset(w, h, -w * offset.current, 0, w, h);
    else state.camera.setViewOffset(w, h, 0, -h * offset.current, w, h);
    const fog = state.scene.fog as FogExp2 | null;
    if (fog) fog.density = MathUtils.damp(fog.density, stage === 0 ? 0.022 : 0.055, 3, delta);
    const cam = state.camera;
    cam.position.x = MathUtils.damp(cam.position.x, pos[0] + pointer.current.x * 0.35, 3, delta);
    cam.position.y = MathUtils.damp(cam.position.y, pos[1] - pointer.current.y * 0.15, 3, delta);
    cam.position.z = MathUtils.damp(cam.position.z, pos[2], 3, delta);
    look.current.lerp(goal.current.set(...target), 1 - Math.exp(-3 * delta));
    cam.lookAt(look.current);
  });
  return null;
}

/** Сигнал «3D готово» — после второго кадра: шейдеры собраны, кадр нарисован. */
function FirstFrame({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 2) onReady();
  });
  return null;
}

interface Props {
  /** Стрелки кампаний на карте (место из реестра событий) или null, если места нет */
  markers: readonly (MapMarker | null)[];
  /** Клик по стрелке: переход к кампании, как кнопка переключателя */
  onSelect: (index: number) => void;
  /** Секция у экрана: вне его кадры не рисуются */
  running: boolean;
  /** Узкий экран: шире угол обзора, меньше частиц */
  narrow: boolean;
  onReady: () => void;
}

export default function Diorama3D({ markers, onSelect, running, narrow, onReady }: Props) {
  const start = cameraAt(progress());
  return (
    <div className={styles.diorama}>
      <Canvas
        dpr={[1, 1.5]}
        shadows="percentage"
        frameloop={running ? 'always' : 'never'}
        camera={{ fov: narrow ? 56 : 36, near: 0.1, far: 60, position: start.pos }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        scene={{ environmentIntensity: 0.35 }}
        onCreated={({ camera }) => camera.lookAt(...start.target)}
      >
        <color attach="background" args={[PALETTE.black]} />
        <fogExp2 attach="fog" args={[PALETTE.black, 0.055]} />
        <Reflections />
        <hemisphereLight args={[PALETTE.ivory, PALETTE.black, 0.25]} />
        {/* Ключевой: низкий боковой тёплый свет, длинные мягкие тени */}
        <directionalLight
          color={PALETTE.ivory}
          intensity={3.2}
          position={[7, 3.4, 4.5]}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
          shadow-radius={6}
          shadow-camera-left={-8}
          shadow-camera-right={8}
          shadow-camera-top={8}
          shadow-camera-bottom={-8}
          shadow-camera-near={1}
          shadow-camera-far={30}
        />
        {/* Контровой: янтарная кромка силуэтов со стороны дымки */}
        <directionalLight color={PALETTE.ivory} intensity={2.2} position={[-5, 4.5, -8]} />
        <Rig />
        <FirstFrame onReady={onReady} />
        <KitProvider>
          <Table />
          <Stage index={0}>
            <OverviewMap markers={markers} narrow={narrow} onSelect={onSelect} />
          </Stage>
          <Stage index={1}>
            <MoscowStage />
          </Stage>
          <Stage index={2}>
            <MidwayStage />
          </Stage>
          <Stage index={3}>
            <StalingradStage />
          </Stage>
          <Stage index={4}>
            <KurskStage />
          </Stage>
          <Stage index={5}>
            <NormandyStage />
          </Stage>
        </KitProvider>
        <Dust count={narrow ? 200 : 460} />
      </Canvas>
      <div className={styles.scrim} aria-hidden="true" />
      <span className={styles.stamp}>Условные макеты · карта: Natural Earth</span>
    </div>
  );
}
