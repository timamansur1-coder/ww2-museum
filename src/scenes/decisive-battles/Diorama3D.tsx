import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  type Group,
  type Material,
  MathUtils,
  type Mesh,
  type MeshStandardMaterial,
  PlaneGeometry,
  type PointLight,
  SRGBColorSpace,
  type SpriteMaterial,
  Vector3,
} from 'three';
import { cameraAt, NODES, type Part } from './diorama';
import styles from './DecisiveBattlesScene.module.css';
import { activeCampaign, DECISIVE_BATTLES_ID } from './timeline';

/**
 * Ленивый модуль 3D-диорамы «Пять решающих кампаний» (Этап 5.5): единственное место,
 * где импортируются three и @react-three/fiber. Камеру ведёт прогресс таймлайна сцены.
 */

// three не читает CSS-переменные: значения из tokens.css; янтарь — только для этого макета
const C = {
  black: '#0a0a09', // --c-black
  charcoal: '#22211e', // --c-charcoal-700
  stone: '#3a3833', // --c-charcoal-500
  ivory: '#efe8d8', // --c-ivory-100
  meta: '#8f887a', // --c-ivory-500
  bordeaux: '#8c1c1c', // --c-red-600
  amber: '#c08a45',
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

/** Рельеф-подложка: пологие холмы и поверх — сетка координат по той же поверхности. */
function Relief() {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(44, 26, 88, 52);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // У узлов рельеф выровнен под постаменты
      const flat = Math.min(1, ...NODES.map((n) => Math.hypot(x - n.at[0], z - n.at[2]) / 3.2));
      pos.setY(
        i,
        (0.45 * Math.sin(x * 0.45) * Math.cos(z * 0.55) + 0.2 * Math.sin(x * 1.1 + z * 0.8)) *
          flat -
          0.2,
      );
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial color={C.charcoal} roughness={1} flatShading />
      </mesh>
      <mesh geometry={geometry} position-y={0.01}>
        <meshBasicMaterial
          color={C.ivory}
          wireframe
          transparent
          opacity={0.05}
          depthWrite={false}
        />
      </mesh>
    </group>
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

/** Узел кампании: постамент, рубеж, стрелка удара, силуэт ориентира и год. Подсветка — у активного. */
function Node({ index, label, narrow }: { index: number; label: string; narrow: boolean }) {
  const node = NODES[index];
  const texture = useLabelTexture(label);
  const glow = useRef(0);
  const ring = useRef<Mesh>(null);
  const arrow = useRef<Group>(null);
  const year = useRef<SpriteMaterial>(null);
  const stone = useRef<MeshStandardMaterial>(null);
  const accent = useRef<MeshStandardMaterial>(null);

  useFrame((_, delta) => {
    const on = activeCampaign(progress()) === index ? 1 : 0;
    glow.current = MathUtils.damp(glow.current, on, 3, delta);
    const k = glow.current;
    if (stone.current) stone.current.emissiveIntensity = 0.02 + k * 0.07;
    if (accent.current) accent.current.emissiveIntensity = 0.2 + k * 1.3;
    if (year.current) year.current.opacity = 0.3 + k * 0.7;
    if (ring.current) (ring.current.material as Material).opacity = 0.15 + k * 0.65;
    // Стрелка удара «дотягивается» до рубежа у активной кампании
    if (arrow.current) arrow.current.scale.x = 0.35 + k * 0.65;
  });

  if (!node) return null;
  return (
    <group position={node.at}>
      <mesh position-y={0.1}>
        <cylinderGeometry args={[1.7, 1.9, 0.3, 48]} />
        <meshStandardMaterial ref={stone} color={C.stone} emissive={C.amber} roughness={0.9} />
      </mesh>
      <mesh ref={ring} position-y={0.27} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.95, 2.02, 64]} />
        <meshBasicMaterial color={C.amber} transparent depthWrite={false} />
      </mesh>
      <group position-y={0.3}>
        {node.landmark.map((part, i) => (
          <Landmark key={i} part={part} />
        ))}
        {/* Рубеж — бордовая полоса; удар — янтарная стрелка поперёк неё */}
        <group rotation-y={node.front}>
          <mesh position={[0, 0.04, 0.35]}>
            <boxGeometry args={[2.6, 0.06, 0.07]} />
            <meshStandardMaterial
              color={C.bordeaux}
              emissive={C.bordeaux}
              emissiveIntensity={0.5}
            />
          </mesh>
          <group ref={arrow} position={[-1.1, 0.12, 1.05]} rotation-y={-Math.PI / 2.6}>
            <mesh position-x={0.5}>
              <boxGeometry args={[1, 0.05, 0.09]} />
              <meshStandardMaterial ref={accent} color={C.amber} emissive={C.amber} />
            </mesh>
            <mesh position-x={1.1} rotation-z={-Math.PI / 2}>
              <coneGeometry args={[0.16, 0.3, 3]} />
              <meshStandardMaterial color={C.amber} emissive={C.amber} emissiveIntensity={0.8} />
            </mesh>
          </group>
        </group>
      </group>
      {/* Год на узком экране не помещается между подписями и переключателем; он есть в подписи кампании */}
      {!narrow && (
        <sprite position={[0, 2.5, 0]} scale={[2.4, 0.6, 1]}>
          <spriteMaterial ref={year} map={texture} transparent depthWrite={false} fog={false} />
        </sprite>
      )}
    </group>
  );
}

function Landmark({ part }: { part: Part }) {
  const [a, b, c] = part.size;
  return (
    <mesh position={part.at}>
      {part.shape === 'box' && <boxGeometry args={[a, b, c]} />}
      {part.shape === 'cylinder' && <cylinderGeometry args={[a, a * 1.2, b, 12]} />}
      {part.shape === 'cone' && <coneGeometry args={[a, b, 4]} />}
      <meshStandardMaterial color={C.meta} roughness={0.8} />
    </mesh>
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
      p[i * 3 + 1] = rand(i * 3 + 1) * 8;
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
          size={0.06}
          transparent
          opacity={0.7}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
    </group>
  );
}

/** Камера: облёт и наезды по прогрессу сцены, плюс лёгкий сдвиг от курсора. Свет — у активного узла. */
function CameraRig() {
  const pointer = usePointer();
  const look = useRef(new Vector3());
  const goal = useRef(new Vector3());
  const light = useRef<PointLight>(null);
  // Узел уходит из-под подписей: на широком экране — вправо, на узком — вниз
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const { width: w, height: h } = size;
    if (w >= 900) camera.setViewOffset(w, h, -w * 0.18, 0, w, h);
    else camera.setViewOffset(w, h, 0, -h * 0.22, w, h);
    return () => camera.clearViewOffset();
  }, [camera, size]);
  useFrame((state, delta) => {
    const p = progress();
    const { pos, target } = cameraAt(p);
    const cam = state.camera;
    cam.position.x = MathUtils.damp(cam.position.x, pos[0] + pointer.current.x * 0.5, 3, delta);
    cam.position.y = MathUtils.damp(cam.position.y, pos[1] - pointer.current.y * 0.3, 3, delta);
    cam.position.z = MathUtils.damp(cam.position.z, pos[2], 3, delta);
    look.current.lerp(goal.current.set(...target), 1 - Math.exp(-3 * delta));
    cam.lookAt(look.current);
    const node = NODES[Math.max(0, activeCampaign(p))];
    if (light.current && node) {
      const l = light.current.position;
      l.set(
        MathUtils.damp(l.x, node.at[0], 3, delta),
        2.4,
        MathUtils.damp(l.z, node.at[2] + 0.8, 3, delta),
      );
    }
  });
  return <pointLight ref={light} color={C.amber} intensity={14} distance={9} decay={2} />;
}

interface Props {
  /** Подписи узлов: годы кампаний из реестра событий */
  labels: readonly string[];
  /** Секция у экрана: вне его кадры не рисуются */
  running: boolean;
  /** Узкий экран: меньше частиц */
  narrow: boolean;
  onReady: () => void;
}

export default function Diorama3D({ labels, running, narrow, onReady }: Props) {
  const start = cameraAt(progress());
  return (
    <div className={styles.diorama}>
      <Canvas
        dpr={[1, 1.5]}
        frameloop={running ? 'always' : 'never'}
        camera={{ fov: narrow ? 52 : 38, near: 0.1, far: 80, position: start.pos }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ camera }) => {
          camera.lookAt(...start.target);
          onReady();
        }}
      >
        <color attach="background" args={[C.black]} />
        <fogExp2 attach="fog" args={[C.black, 0.045]} />
        <ambientLight color={C.ivory} intensity={0.25} />
        {/* Контровой свет из-за макета: силуэты читаются по кромке */}
        <directionalLight color={C.ivory} intensity={2.2} position={[-6, 9, -14]} />
        <directionalLight color={C.amber} intensity={0.35} position={[8, 4, 10]} />
        <CameraRig />
        <Relief />
        {NODES.map((n, i) => (
          <Node key={n.id} index={i} label={labels[i] ?? ''} narrow={narrow} />
        ))}
        <Dust count={narrow ? 260 : 650} />
      </Canvas>
      <span className={styles.stamp}>Условный макет · не карта</span>
    </div>
  );
}
