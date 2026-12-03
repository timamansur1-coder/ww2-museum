import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  type DirectionalLight,
  type Group,
  MathUtils,
  Object3D,
  PlaneGeometry,
  type SpotLight,
  SRGBColorSpace,
  type SpriteMaterial,
  Vector3,
} from 'three';
import { cameraAt, heightAt, NODES, SEA, TABLE, terrainColor } from './diorama';
import {
  KitProvider,
  KurskModel,
  MidwayModel,
  MoscowModel,
  NormandyModel,
  StalingradModel,
} from './DioramaModels';
import styles from './DecisiveBattlesScene.module.css';
import { activeCampaign, DECISIVE_BATTLES_ID } from './timeline';

/**
 * Ленивый модуль 3D-диорамы «Пять решающих кампаний» (Этап 5.5): единственное место
 * (вместе с DioramaModels), где импортируются three и @react-three/fiber.
 * Камеру ведёт прогресс таймлайна сцены; свет — музейный: заполняющий, ключевой с тенями,
 * контровой и акцентный прожектор на активной кампании.
 */

// three не читает CSS-переменные: значения из tokens.css; янтарь и вода — только для макета
const C = {
  black: '#0a0a09', // --c-black
  ivory: '#efe8d8', // --c-ivory-100
  ivoryDim: '#c9c1ae', // --c-ivory-300
  earth: '#2a2620',
  amber: '#c08a45',
  warm: '#f3dfb8',
  water: '#3a4f56',
};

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

/** Цельный стол диорамы: рельеф зон (снег, океан, Волга, степь, побережье) с цветами вершин. */
function Terrain() {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(TABLE.width, TABLE.depth, 264, 156);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, heightAt(x, z));
      const [r, gr, b] = terrainColor(x, z);
      c.setRGB(r, gr, b, SRGBColorSpace);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.95} />
    </mesh>
  );
}

/** Водная гладь: одна плоскость на уровне моря — океан у Мидуэя, Волга, Ла-Манш. */
function Water() {
  return (
    <mesh position-y={SEA} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[TABLE.width, TABLE.depth]} />
      <meshStandardMaterial
        color={C.water}
        roughness={0.12}
        metalness={0.4}
        transparent
        opacity={0.9}
      />
    </mesh>
  );
}

/** Подпись года на 2D-холсте → текстура спрайта (без DOM-оверлеев и внешних шрифтов). */
function useLabelTexture(text: string) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = '500 72px "IBM Plex Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = C.ivory;
      ctx.fillText(text, 256, 64);
    }
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [text]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Высота подписи года над узлом: выше самой высокой модели. */
const LABEL_Y = [2.75, 1.9, 1.75, 1.3, 2.75];

function renderModel(index: number, glow: RefObject<number>): ReactNode {
  switch (NODES[index]?.id) {
    case 'moscow':
      return <MoscowModel />;
    case 'midway':
      return <MidwayModel />;
    case 'stalingrad':
      return <StalingradModel glow={glow} />;
    case 'kursk':
      return <KurskModel />;
    case 'normandy':
      return <NormandyModel />;
    default:
      return null;
  }
}

/** Узел кампании: модель и год; подсветка (0…1) плавно следует за активной кампанией. */
function Node({ index, label, narrow }: { index: number; label: string; narrow: boolean }) {
  const node = NODES[index];
  const texture = useLabelTexture(label);
  const glow = useRef(0);
  const year = useRef<SpriteMaterial>(null);
  useFrame((_, delta) => {
    const on = activeCampaign(progress()) === index ? 1 : 0;
    glow.current = MathUtils.damp(glow.current, on, 3, delta);
    if (year.current) year.current.opacity = 0.35 + glow.current * 0.65;
  });
  if (!node) return null;
  return (
    <group position={node.at}>
      {renderModel(index, glow)}
      {/* Год на узком экране не помещается между подписями и переключателем; он есть в подписи кампании */}
      {!narrow && (
        <sprite position={[0, LABEL_Y[index] ?? 2, 0]} scale={[1.6, 0.4, 1]}>
          <spriteMaterial ref={year} map={texture} transparent depthWrite={false} fog={false} />
        </sprite>
      )}
    </group>
  );
}

// Детерминированный шум вместо Math.random: рендер остаётся чистым, раскладка стабильна
const rand = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/** Поле светящихся пылинок: медленный дрейф и мягкий параллакс от курсора. */
function Dust({ count }: { count: number }) {
  const pointer = usePointer();
  const group = useRef<Group>(null);
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (rand(i * 3) - 0.5) * 34;
      p[i * 3 + 1] = 0.6 + rand(i * 3 + 1) * 6;
      p[i * 3 + 2] = (rand(i * 3 + 2) - 0.5) * 20;
    }
    g.setAttribute('position', new BufferAttribute(p, 3));
    return g;
  }, [count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    g.rotation.y += delta * 0.01;
    g.position.y = Math.sin(state.clock.elapsedTime * 0.2) * 0.3;
    g.position.x = MathUtils.damp(g.position.x, pointer.current.x * 0.8, 2, delta);
    g.position.z = MathUtils.damp(g.position.z, pointer.current.y * 0.5, 2, delta);
  });
  return (
    <group ref={group}>
      <points geometry={geometry}>
        <pointsMaterial
          color={C.amber}
          size={0.04}
          transparent
          opacity={0.55}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
    </group>
  );
}

/**
 * Камера и свет по прогрессу сцены. Камера: облёт и наезды, лёгкий сдвиг от курсора.
 * Ключевой свет с тенью и прожектор едут за активной кампанией: тень считается только у неё.
 */
function Rig() {
  const pointer = usePointer();
  const look = useRef(new Vector3());
  const goal = useRef(new Vector3());
  const focus = useRef(new Vector3());
  const key = useRef<DirectionalLight>(null);
  const spot = useRef<SpotLight>(null);
  const target = useMemo(() => new Object3D(), []);
  // Узел уходит из-под подписей: на широком экране — вправо, на узком — вниз
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const { width: w, height: h } = size;
    if (w >= 900) camera.setViewOffset(w, h, -w * 0.18, 0, w, h);
    else camera.setViewOffset(w, h, 0, -h * 0.26, w, h);
    return () => camera.clearViewOffset();
  }, [camera, size]);
  useFrame((state, delta) => {
    const p = progress();
    const { pos, target: aim } = cameraAt(p);
    const cam = state.camera;
    cam.position.x = MathUtils.damp(cam.position.x, pos[0] + pointer.current.x * 0.4, 3, delta);
    cam.position.y = MathUtils.damp(cam.position.y, pos[1] - pointer.current.y * 0.2, 3, delta);
    cam.position.z = MathUtils.damp(cam.position.z, pos[2], 3, delta);
    look.current.lerp(goal.current.set(...aim), 1 - Math.exp(-3 * delta));
    cam.lookAt(look.current);

    const node = NODES[Math.max(0, activeCampaign(p))];
    if (!node) return;
    const f = focus.current;
    f.set(MathUtils.damp(f.x, node.at[0], 3, delta), 0, MathUtils.damp(f.z, node.at[2], 3, delta));
    target.position.copy(f);
    target.updateMatrixWorld();
    key.current?.position.set(f.x + 4, 7, f.z + 5);
    spot.current?.position.set(f.x + 0.6, 5.5, f.z + 2.8);
  });
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={key}
        color={C.ivory}
        intensity={2.6}
        target={target}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-4.5}
        shadow-camera-near={1}
        shadow-camera-far={20}
      />
      <spotLight
        ref={spot}
        color={C.warm}
        intensity={30}
        angle={0.55}
        penumbra={0.7}
        distance={14}
        decay={2}
        target={target}
      />
    </>
  );
}

/**
 * Сигнал «3D готово» — после второго кадра: к этому времени шейдеры скомпилированы
 * и кадр нарисован, только тогда SVG-гравюру можно скрыть.
 */
function FirstFrame({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 2) onReady();
  });
  return null;
}

interface Props {
  /** Подписи узлов: годы кампаний из реестра событий */
  labels: readonly string[];
  /** Секция у экрана: вне его кадры не рисуются */
  running: boolean;
  /** Узкий экран: меньше частиц, без подписей годов на макете */
  narrow: boolean;
  onReady: () => void;
}

export default function Diorama3D({ labels, running, narrow, onReady }: Props) {
  const start = cameraAt(progress());
  return (
    <div className={styles.diorama}>
      <Canvas
        dpr={[1, 1.5]}
        shadows="percentage"
        frameloop={running ? 'always' : 'never'}
        camera={{ fov: narrow ? 58 : 38, near: 0.1, far: 80, position: start.pos }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ camera }) => camera.lookAt(...start.target)}
      >
        <color attach="background" args={[C.black]} />
        <fogExp2 attach="fog" args={[C.black, 0.024]} />
        {/* Заполняющий свет: небо — слоновая кость, снизу — тёплая земля */}
        <hemisphereLight args={[C.ivory, C.earth, 1.1]} />
        {/* Контровой: кромки силуэтов отделяются от фона */}
        <directionalLight color={C.ivoryDim} intensity={1.3} position={[-6, 6, -12]} />
        <Rig />
        <FirstFrame onReady={onReady} />
        <KitProvider>
          <Terrain />
          <Water />
          {NODES.map((n, i) => (
            <Node key={n.id} index={i} label={labels[i] ?? ''} narrow={narrow} />
          ))}
        </KitProvider>
        <Dust count={narrow ? 220 : 520} />
      </Canvas>
      <span className={styles.stamp}>Условный макет · не карта</span>
    </div>
  );
}
