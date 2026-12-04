import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  BufferGeometry,
  IcosahedronGeometry,
  type InstancedMesh,
  Line,
  LineDashedMaterial,
  type Group,
  type Material,
  type Mesh,
  MathUtils,
  MeshStandardMaterial,
  Object3D,
  PMREMGenerator,
  type PointLight,
  type Sprite,
  Vector3,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BAY_Z,
  bridges,
  BURST,
  cameraAt,
  cityBlocks,
  DOME,
  pairs,
  RELEASE,
  RIVERS,
  stateAt,
} from './drop3d';
import styles from './NuclearDropScene.module.css';
import { NUCLEAR_DROP_ID } from './timeline';

/**
 * Ленивый модуль 3D-сцены «Атомная эра» (Этап 5.6): единственное место сцены, где импортируются
 * three и @react-three/fiber. Условный архитектурный макет города в дельте реки — целый и спокойный:
 * разрушения не показываем. Над макетом пролетает самолёт, по пунктиру падает объект, одна мягкая
 * вспышка, затем поднимается облако и расходится кольцо. Всё — функция прогресса прокрутки (drop3d.ts),
 * поэтому прокрутка назад возвращает то же состояние.
 */

/** Палитра музея — та же, что у диорам 5.5 */
const C = {
  black: '#0a0a09',
  graphite: '#2a2824',
  graphiteDeep: '#181715',
  bronze: '#c8b896',
  ivory: '#efe8d8',
  sea: '#12304d',
  cloud: '#b8ae9b',
  warm: '#ffd9a0',
};

const progress = () => ScrollTrigger.getById(NUCLEAR_DROP_ID)?.animation?.progress() ?? 0;

/** Мягкие отражения бронзы и воды: RoomEnvironment через PMREM (как у диорам 5.5) */
function Reflections() {
  const gl = useThree((st) => st.gl);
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

// ── Макет: стол, вода, кварталы, мосты, здание с куполом ─────────────────────────────────

const BLOCKS = cityBlocks();
const BRIDGES = bridges();
const SEGMENTS = RIVERS.flatMap((r) =>
  pairs(r.path).map(([a, b]) => {
    return {
      x: (a[0] + b[0]) / 2,
      z: (a[1] + b[1]) / 2,
      // Чуть длиннее отрезка: стыки рукавов без щелей
      length: Math.hypot(b[0] - a[0], b[1] - a[1]) + r.width,
      width: r.width,
      angle: -Math.atan2(b[1] - a[1], b[0] - a[0]),
    };
  }),
);

function Water() {
  return (
    <meshPhysicalMaterial
      color={C.sea}
      roughness={0.3}
      metalness={0}
      specularIntensity={0.04}
      envMapIntensity={0.5}
    />
  );
}

function Blocks() {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    BLOCKS.forEach((b, i) => {
      o.position.set(b.x, b.h / 2, b.z);
      o.scale.set(b.w, b.h, b.d);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, BLOCKS.length]} castShadow receiveShadow>
      <boxGeometry />
      <meshStandardMaterial color={C.bronze} roughness={0.5} metalness={0.45} />
    </instancedMesh>
  );
}

/** Условное здание с куполом у реки: корпус, барабан, купол — без деталей реального здания */
function DomeHall() {
  return (
    <group position={[DOME[0], 0, DOME[1]]} rotation-y={0.35}>
      <mesh position-y={0.11} castShadow receiveShadow>
        <boxGeometry args={[0.36, 0.22, 0.26]} />
        <meshStandardMaterial color={C.ivory} roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position-y={0.27} castShadow>
        <cylinderGeometry args={[0.075, 0.075, 0.1, 24]} />
        <meshStandardMaterial color={C.ivory} roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position-y={0.32} castShadow>
        <sphereGeometry args={[0.075, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={C.bronze} roughness={0.35} metalness={0.7} />
      </mesh>
    </group>
  );
}

function Model() {
  return (
    <group>
      {/* Стол макета в бронзовой раме */}
      <mesh position-y={-0.32} receiveShadow>
        <boxGeometry args={[16.4, 0.5, 12.4]} />
        <meshStandardMaterial color={C.bronze} roughness={0.38} metalness={0.55} />
      </mesh>
      <mesh position-y={-0.1} receiveShadow>
        <boxGeometry args={[16, 0.2, 12]} />
        <meshStandardMaterial color={C.graphite} roughness={0.9} metalness={0.1} />
      </mesh>
      {/* Залив на юге */}
      <mesh position={[0, 0.004, (BAY_Z + 6) / 2]} receiveShadow>
        <boxGeometry args={[16, 0.01, 6 - BAY_Z]} />
        <Water />
      </mesh>
      {SEGMENTS.map((s, i) => (
        <mesh key={i} position={[s.x, 0.005, s.z]} rotation-y={s.angle} receiveShadow>
          <boxGeometry args={[s.length, 0.012, s.width]} />
          <Water />
        </mesh>
      ))}
      {BRIDGES.map((b, i) => (
        <mesh key={i} position={[b.x, 0.03, b.z]} rotation-y={b.angle} castShadow receiveShadow>
          <boxGeometry args={[b.length, 0.025, 0.07]} />
          <meshStandardMaterial color={C.bronze} roughness={0.4} metalness={0.6} />
        </mesh>
      ))}
      <Blocks />
      <DomeHall />
    </group>
  );
}

// ── Самолёт, след, пунктир, объект ───────────────────────────────────────────────────────

const metal = { color: '#8d8573', roughness: 0.35, metalness: 0.75 } as const;

/** Условный силуэт четырёхмоторного самолёта без опознавательных знаков; нос — по +x */
function Plane() {
  return (
    <group>
      <mesh rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.05, 0.035, 1.1, 16]} />
        <meshStandardMaterial {...metal} />
      </mesh>
      <mesh position-x={0.55}>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshStandardMaterial {...metal} />
      </mesh>
      <mesh position-x={0.08}>
        <boxGeometry args={[0.17, 0.015, 1.5]} />
        <meshStandardMaterial {...metal} />
      </mesh>
      <mesh position-x={-0.48}>
        <boxGeometry args={[0.1, 0.012, 0.48]} />
        <meshStandardMaterial {...metal} />
      </mesh>
      <mesh position={[-0.48, 0.09, 0]}>
        <boxGeometry args={[0.13, 0.17, 0.012]} />
        <meshStandardMaterial {...metal} />
      </mesh>
      {[-0.58, -0.3, 0.3, 0.58].map((z) => (
        <mesh key={z} position={[0.13, -0.015, z]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.025, 0.028, 0.18, 12]} />
          <meshStandardMaterial {...metal} />
        </mesh>
      ))}
    </group>
  );
}

const START_X = -9;
const TRAIL_POINTS = 64;

function Flight() {
  const plane = useRef<Group>(null);
  const trail = useRef<Mesh>(null);
  const object = useRef<Mesh>(null);
  const line = useRef<Line>(null);
  // Пунктир падения: точки по той же кривой, что и объект (t²); рисуется постепенно
  const dashed = useMemo(() => {
    const points = Array.from({ length: TRAIL_POINTS + 1 }, (_, i) => {
      const t = (i / TRAIL_POINTS) ** 2;
      return new Vector3(...RELEASE).lerp(new Vector3(...BURST), t);
    });
    const line = new Line(
      new BufferGeometry().setFromPoints(points),
      new LineDashedMaterial({ color: C.ivory, dashSize: 0.12, gapSize: 0.09, transparent: true }),
    );
    line.computeLineDistances();
    return line;
  }, []);
  useEffect(
    () => () => {
      dashed.geometry.dispose();
      (dashed.material as Material).dispose();
    },
    [dashed],
  );
  useFrame(() => {
    const s = stateAt(progress());
    const p = plane.current;
    if (p) {
      p.position.x = s.plane.x;
      p.visible = s.plane.opacity > 0.01;
      p.traverse((m) => {
        const mat = (m as Mesh).material as Material | undefined;
        if (mat) {
          mat.transparent = s.plane.opacity < 1;
          mat.opacity = s.plane.opacity;
        }
      });
    }
    const t = trail.current;
    if (t) {
      // След тянется от края макета до хвоста; гаснет вместе с самолётом
      const length = Math.max(0.001, s.plane.x - 0.55 - START_X);
      t.scale.x = length;
      t.position.x = START_X + length / 2;
      t.visible = s.plane.opacity > 0.01;
      (t.material as Material).opacity = 0.3 * s.plane.opacity;
    }
    const l = line.current;
    if (l) {
      l.geometry.setDrawRange(0, Math.round(s.trajectory.drawn * TRAIL_POINTS) + 1);
      l.visible = s.trajectory.drawn > 0 && s.trajectory.opacity > 0;
      (l.material as Material).opacity = 0.6 * s.trajectory.opacity;
    }
    const o = object.current;
    if (o) {
      o.position.set(...s.object.at);
      o.visible = s.object.opacity > 0;
    }
  });
  return (
    <>
      <group ref={plane} position={[START_X, RELEASE[1], RELEASE[2]]} scale={1.5}>
        <Plane />
      </group>
      <mesh ref={trail} position={[0, RELEASE[1], RELEASE[2]]}>
        <boxGeometry args={[1, 0.035, 0.22]} />
        <meshBasicMaterial color={C.ivory} transparent depthWrite={false} />
      </mesh>
      <primitive ref={line} object={dashed} />
      <mesh ref={object} rotation-z={Math.PI / 2}>
        <capsuleGeometry args={[0.035, 0.09, 4, 12]} />
        <meshStandardMaterial color={C.graphiteDeep} roughness={0.5} metalness={0.6} />
      </mesh>
    </>
  );
}

// ── Вспышка, облако, кольцо ──────────────────────────────────────────────────────────────

/** Клуб облака: гладкая сфера с мягко «вспученной» поверхностью */
function puffGeometry(seed: number) {
  // Общие вершины слиты: сдвиг и нормали у соседних граней совпадают — без граней и щелей
  const ico = new IcosahedronGeometry(1, 4);
  ico.deleteAttribute('normal');
  ico.deleteAttribute('uv');
  const g = mergeVertices(ico);
  ico.dispose();
  const pos = g.getAttribute('position');
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 4.1 + seed) * Math.sin(v.y * 3.7 + seed * 2) * Math.sin(v.z * 4.3 + seed * 3);
    v.multiplyScalar(1 + 0.12 * n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Клубы шапки облака: [x, y, z, радиус] относительно её центра */
const CAP: readonly [number, number, number, number][] = [
  [0, 0.15, 0, 0.75],
  ...Array.from({ length: 9 }, (_, i): [number, number, number, number] => {
    const a = (i / 9) * Math.PI * 2;
    return [Math.cos(a) * 0.85, (i % 2) * 0.12, Math.sin(a) * 0.85, 0.5 + (i % 3) * 0.06];
  }),
  [0.25, 0.55, -0.1, 0.5],
  [-0.3, 0.5, 0.2, 0.45],
];
/** Клубы ствола и юбки у основания: [y, радиус] */
const STEM: readonly [number, number][] = [
  [0.15, 0.55],
  [0.55, 0.4],
  [0.95, 0.33],
  [1.35, 0.3],
  [1.75, 0.3],
  [2.15, 0.32],
];
const STEM_HEIGHT = 2.6;

function Burst() {
  const glow = useRef<Sprite>(null);
  const light = useRef<PointLight>(null);
  const cloud = useRef<Group>(null);
  const cap = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  // Одна форма клуба; разнообразие — поворотом каждого клуба
  const puff = useMemo(() => puffGeometry(1.7), []);
  // Мягкое пятно вспышки: радиальный градиент без резкого края
  const halo = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,240,215,1)');
      g.addColorStop(0.25, 'rgba(255,217,160,0.55)');
      g.addColorStop(1, 'rgba(255,217,160,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    return new CanvasTexture(canvas);
  }, []);
  // Один материал на все клубы: прозрачность и отсвет меняются разом
  const cloudMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: C.cloud,
        emissive: C.warm,
        roughness: 1,
        metalness: 0,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  useEffect(
    () => () => {
      puff.dispose();
      halo.dispose();
      cloudMat.dispose();
    },
    [puff, halo, cloudMat],
  );
  useFrame(() => {
    const s = stateAt(progress());
    if (glow.current) {
      glow.current.visible = s.flash > 0.001;
      glow.current.scale.setScalar(1 + s.flash * 9);
      (glow.current.material as Material).opacity = s.flash;
    }
    if (light.current) light.current.intensity = s.flash * 120;
    const c = cloud.current;
    if (c) {
      c.visible = s.cloud > 0.001;
      // Ствол растёт вверх, шапка поднимается и раскрывается
      c.scale.set(0.35 + 0.65 * s.cloud, 0.05 + 0.95 * s.cloud, 0.35 + 0.65 * s.cloud);
      // Материал у клубов общий; тёплый отсвет внутри — в первые мгновения, затем ровный серо-бежевый
      const mat = (c.children[0] as Mesh | undefined)?.material as MeshStandardMaterial | undefined;
      if (mat) {
        mat.opacity = Math.min(1, s.cloud * 5) * 0.94;
        mat.emissiveIntensity = 0.5 * (1 - s.cloud);
      }
    }
    if (cap.current) cap.current.scale.setScalar(0.4 + 0.6 * s.cloud);
    if (ring.current) {
      ring.current.scale.setScalar(7 * s.ring.scale);
      ring.current.visible = s.ring.opacity > 0.001;
      (ring.current.material as Material).opacity = 0.55 * s.ring.opacity;
    }
  });
  return (
    <>
      <sprite ref={glow} position={BURST}>
        <spriteMaterial map={halo} transparent blending={AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight
        ref={light}
        position={BURST}
        color={C.warm}
        distance={14}
        decay={1.6}
        intensity={0}
      />
      <group ref={cloud} position={[BURST[0], 0, BURST[2]]}>
        {STEM.map(([y, r], i) => (
          <mesh
            key={i}
            geometry={puff}
            material={cloudMat}
            position-y={y}
            rotation={[i, i * 2, 0]}
            scale={r}
          />
        ))}
        <group ref={cap} position-y={STEM_HEIGHT + 0.4}>
          {CAP.map(([x, y, z, r], i) => (
            <mesh
              key={i}
              geometry={puff}
              material={cloudMat}
              position={[x, y, z]}
              rotation={[i * 1.3, i, 0]}
              scale={[r, r * 0.8, r]}
            />
          ))}
        </group>
      </group>
      <mesh ref={ring} position={[BURST[0], 0.04, BURST[2]]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.9, 1, 128]} />
        <meshBasicMaterial color={C.ivory} transparent depthWrite={false} />
      </mesh>
    </>
  );
}

// ── Камера и холст ───────────────────────────────────────────────────────────────────────

/**
 * Кадры по требованию (frameloop="demand"): макет неподвижен, пока стоит прокрутка, —
 * перерисовываем, только когда меняется прогресс сцены или камера ещё доезжает до цели.
 * Иначе холст занимал бы видеокарту каждый кадр и отнимал плавность у прокрутки страницы.
 */
function Rig({ running }: { running: boolean }) {
  const look = useRef(new Vector3());
  const goal = useRef(new Vector3());
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => {
    if (!running) return;
    let last = -1;
    const tick = () => {
      const p = progress();
      if (p !== last) {
        last = p;
        invalidate();
      }
    };
    gsap.ticker.add(tick);
    invalidate();
    return () => gsap.ticker.remove(tick);
  }, [running, invalidate]);
  useFrame((state, delta) => {
    const { pos, target } = cameraAt(progress());
    const cam = state.camera;
    // delta после паузы бывает большим — без ограничения камера прыгала бы в цель
    const dt = Math.min(delta, 0.05);
    cam.position.x = MathUtils.damp(cam.position.x, pos[0], 3, dt);
    cam.position.y = MathUtils.damp(cam.position.y, pos[1], 3, dt);
    cam.position.z = MathUtils.damp(cam.position.z, pos[2], 3, dt);
    look.current.lerp(goal.current.set(...target), 1 - Math.exp(-3 * dt));
    cam.lookAt(look.current);
    const moving =
      cam.position.distanceToSquared(new Vector3(...pos)) > 1e-5 ||
      look.current.distanceToSquared(goal.current) > 1e-5;
    if (moving) state.invalidate();
  });
  return null;
}

/** Сигнал «3D готово» — после второго кадра: шейдеры собраны, кадр нарисован. */
function FirstFrame({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame((state) => {
    frames.current += 1;
    if (frames.current < 2) state.invalidate();
    if (frames.current === 2) onReady();
  });
  return null;
}

interface Props {
  /** Секция у экрана: вне его кадры не рисуются */
  running: boolean;
  /** Узкий экран: шире угол обзора */
  narrow: boolean;
  onReady: () => void;
  /** Потерян контекст WebGL: сцена возвращает 2D-кадр */
  onFail: () => void;
}

export default function NuclearDrop3D({ running, narrow, onReady, onFail }: Props) {
  const start = cameraAt(progress());
  return (
    <div className={styles.diorama}>
      <Canvas
        dpr={[1, 1.5]}
        shadows="percentage"
        frameloop={running ? 'demand' : 'never'}
        camera={{ fov: narrow ? 58 : 36, near: 0.1, far: 80, position: start.pos }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        scene={{ environmentIntensity: 0.35 }}
        onCreated={({ camera, gl }) => {
          camera.lookAt(...start.target);
          // Тени отбрасывает только неподвижный макет: карта теней считается один раз
          gl.shadowMap.autoUpdate = false;
          gl.shadowMap.needsUpdate = true;
          gl.domElement.addEventListener('webglcontextlost', onFail, { once: true });
        }}
      >
        <color attach="background" args={[C.black]} />
        <fogExp2 attach="fog" args={[C.black, 0.035]} />
        <Reflections />
        <hemisphereLight args={[C.ivory, C.black, 0.3]} />
        <directionalLight
          color={C.ivory}
          intensity={2.6}
          position={[7, 4, 5]}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={9}
          shadow-camera-bottom={-9}
          shadow-camera-near={1}
          shadow-camera-far={30}
        />
        <directionalLight color={C.ivory} intensity={1.6} position={[-5, 5, -8]} />
        <Rig running={running} />
        <FirstFrame onReady={onReady} />
        <Model />
        <Flight />
        <Burst />
      </Canvas>
      <div className={styles.scrim} aria-hidden="true" />
      <span className={styles.stamp3d}>Условный макет · не фотография</span>
    </div>
  );
}
