import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  BufferGeometry,
  type DirectionalLight,
  type Group,
  type HemisphereLight,
  Line,
  LineDashedMaterial,
  type Material,
  type Mesh,
  MathUtils,
  PMREMGenerator,
  Vector3,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Cloud, Dust, Flash, Shock } from './Blast';
import { Fires } from './Fires';
import { C, CityModel } from './CityModel';
import { BURST, cameraAt, type DropState, RELEASE, stateAt } from './drop3d';
import styles from './NuclearDropScene.module.css';
import { FLASH_PEAK, NUCLEAR_DROP_ID } from './timeline';

/**
 * Ленивый модуль 3D-сцены «Атомная эра» (Этап 5.6): единственное место сцены, где импортируются
 * three и @react-three/fiber. Условный архитектурный макет города в дельте реки (CityModel.tsx);
 * пролёт самолёта и пунктир падения; одна мягкая вспышка, фронт ударной волны, пыль и облако
 * (Blast.tsx); после фронта часть крыш в центре оседает (CityModel.tsx), очаги и дым (Fires.tsx);
 * здание с куполом стоит, людей нет.
 * Всё — функция прогресса прокрутки (drop3d.ts), поэтому прокрутка назад возвращает то же состояние.
 */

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

/** Состояние сцены на этот кадр: считается один раз и раздаётся слоям через ref */
function useDropState() {
  const state = useRef<DropState | null>(null);
  // Приоритет -1: раньше остальных useFrame этого кадра
  useFrame(() => {
    state.current = stateAt(progress());
  }, -1);
  return state;
}

function Flight({ state }: { state: RefObject<DropState | null> }) {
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
    const s = state.current;
    if (!s) return;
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
        <meshStandardMaterial color={C.graphite} roughness={0.5} metalness={0.6} />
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

/**
 * Свет макета. Во время вспышки рассеянный и ключевой свет приглушаются пропорционально flash —
 * так видны радиальные тени от вспышки; тот же единственный пик, что у вспышки (WCAG 2.3.1).
 */
function Lights({ state }: { state: RefObject<DropState | null> }) {
  const hemi = useRef<HemisphereLight>(null);
  const key = useRef<DirectionalLight>(null);
  const fill = useRef<DirectionalLight>(null);
  useFrame(({ scene }) => {
    const k = 1 - 0.85 * ((state.current?.flash ?? 0) / FLASH_PEAK);
    if (hemi.current) hemi.current.intensity = 0.3 * k;
    if (key.current) key.current.intensity = 2.6 * k;
    if (fill.current) fill.current.intensity = 1.6 * k;
    scene.environmentIntensity = 0.35 * k;
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={[C.ivory, C.black, 0.3]} />
      <directionalLight
        ref={key}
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
      <directionalLight ref={fill} color={C.ivory} intensity={1.6} position={[-5, 5, -8]} />
    </>
  );
}

function Scene({ narrow, running }: { narrow: boolean; running: boolean }) {
  const state = useDropState();
  return (
    <>
      <Lights state={state} />
      <CityModel state={state} />
      <Flight state={state} />
      <Flash state={state} />
      <Shock state={state} />
      <Dust state={state} count={narrow ? 2000 : 4200} />
      <Cloud state={state} counts={narrow ? CLOUD_NARROW : CLOUD_WIDE} />
      <Fires state={state} running={running} />
    </>
  );
}

/** Частиц облака: столб, шапка, воротник с юбкой, ядро, пыль у основания (узкий экран — вдвое меньше) */
const CLOUD_WIDE = [3200, 5200, 1800, 900, 1400] as const;
const CLOUD_NARROW = [1600, 2600, 900, 450, 700] as const;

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
        camera={{ fov: narrow ? 58 : 36, near: 0.1, far: 100, position: start.pos }}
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
        <fogExp2 attach="fog" args={[C.black, 0.026]} />
        <Reflections />
        <Rig running={running} />
        <FirstFrame onReady={onReady} />
        <Scene narrow={narrow} running={running} />
      </Canvas>
      <div className={styles.scrim} aria-hidden="true" />
      <span className={styles.stamp3d}>Условный макет · не фотография</span>
    </div>
  );
}
