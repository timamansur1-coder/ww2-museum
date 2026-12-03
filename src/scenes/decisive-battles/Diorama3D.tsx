import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ExtrudeGeometry,
  type Group,
  MathUtils,
  PMREMGenerator,
  Shape,
  SRGBColorSpace,
  type Sprite,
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
} from './DioramaModels';
import styles from './DecisiveBattlesScene.module.css';
import { DECISIVE_BATTLES_ID } from './timeline';

/**
 * Ленивый модуль 3D-экспозиции «Пять решающих кампаний» (Этап 5.5): единственное место
 * (вместе с DioramaModels), где импортируются three и @react-three/fiber.
 * Общий план — рельефная карта с пятью янтарными маяками; дальше по прокрутке на подиум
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
      // Кольцо целиком в западном полушарии (Чукотка за 180°, Аляска) — продолжение к востоку
      const shift = Math.max(...outer.map((p) => p[0])) < -30 ? 360 : 0;
      const clipped = clipRing(
        outer.map(([lon, lat]) => [lon + shift, lat]),
        west,
        east,
        south,
        north,
      );
      if (clipped.length < 3) continue;
      // project сам переносит западные долготы: передаём исходные
      const pts = clipped.map(([lon, lat]) => project(lon - shift, lat));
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
      pts.push(a[0], 0.005, a[1], b[0], 0.005, b[1]);
    for (let lon = -10; lon <= 190; lon += 10) add(project(lon, south), project(lon, north));
    for (let lat = 10; lat <= 70; lat += 10) add(project(west, lat), project(east, lat));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

/** Мягкое свечение маяка: радиальный градиент на холсте. */
function useGlowTexture() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grd.addColorStop(0, 'rgba(255,214,150,1)');
      grd.addColorStop(0.25, 'rgba(224,164,83,0.55)');
      grd.addColorStop(1, 'rgba(224,164,83,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, 128, 128);
    }
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function Beacon({ at, phase, glow }: { at: [number, number]; phase: number; glow: CanvasTexture }) {
  const sprite = useRef<Sprite>(null);
  useFrame((state) => {
    const k = 1 + 0.18 * Math.sin(state.clock.elapsedTime * 1.6 + phase);
    sprite.current?.scale.setScalar(0.2 * k);
  });
  return (
    <group position={[at[0], 0.1, at[1]]}>
      <mesh>
        <sphereGeometry args={[0.035, 16, 12]} />
        <meshBasicMaterial color={PALETTE.amber} toneMapped={false} />
      </mesh>
      <mesh position-y={0.35}>
        <cylinderGeometry args={[0.003, 0.003, 0.7, 4]} />
        <meshBasicMaterial
          color={PALETTE.amber}
          transparent
          opacity={0.45}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <sprite ref={sprite}>
        <spriteMaterial
          map={glow}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
    </group>
  );
}

const LAND_URL = `${import.meta.env.BASE_URL}map/ne_110m_land.geojson`;

function OverviewMap({ places }: { places: readonly ([number, number] | null)[] }) {
  const { m } = useKit();
  const [land, setLand] = useState<ExtrudeGeometry | null>(null);
  const graticule = useGraticule();
  const glow = useGlowTexture();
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
      // Без подложки остаются маяки на плите: сбой загрузки не ошибка экспозиции
      .catch(() => undefined);
    return () => {
      abort.abort();
      built?.dispose();
    };
  }, []);
  return (
    <group>
      {land && <mesh geometry={land} material={m.land} castShadow receiveShadow />}
      <lineSegments geometry={graticule}>
        <lineBasicMaterial color={PALETTE.ivory} transparent opacity={0.1} />
      </lineSegments>
      {places.map(
        (p, i) => p && <Beacon key={i} at={project(p[0], p[1])} phase={i * 1.3} glow={glow} />,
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

/** Камера по прогрессу: медленный наезд и облёт внутри окна, лёгкий сдвиг от курсора. */
function Rig() {
  const pointer = usePointer();
  const look = useRef(new Vector3());
  const goal = useRef(new Vector3());
  // Макет уходит из-под подписей: на широком экране — вправо, на узком — вниз
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const { width: w, height: h } = size;
    if (w >= 900) camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
    else camera.setViewOffset(w, h, 0, -h * 0.24, w, h);
    return () => camera.clearViewOffset();
  }, [camera, size]);
  useFrame((state, delta) => {
    const { pos, target } = cameraAt(progress());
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
  /** Места кампаний из реестра событий: [долгота, широта] или null, если места нет */
  places: readonly ([number, number] | null)[];
  /** Секция у экрана: вне его кадры не рисуются */
  running: boolean;
  /** Узкий экран: шире угол обзора, меньше частиц */
  narrow: boolean;
  onReady: () => void;
}

export default function Diorama3D({ places, running, narrow, onReady }: Props) {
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
            <OverviewMap places={places} />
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
