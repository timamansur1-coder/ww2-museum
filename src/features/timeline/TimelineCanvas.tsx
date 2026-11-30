import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, MathUtils, SRGBColorSpace } from 'three';
import type { WarEvent } from '../../types/history';
import { YEARS, yearOf, type Year } from './timelineState';
import styles from './Timeline.module.css';

// three не читает CSS-переменные: значения продублированы из tokens.css
const C = {
  black: '#0a0a09', // --c-black
  charcoal: '#22211e', // --c-charcoal-700
  line: '#3a3833', // --c-charcoal-500
  military: '#56613f', // --c-military-500
  ivory: '#efe8d8', // --c-ivory-100
  meta: '#8f887a', // --c-ivory-500
};

const SPACING = 4;
const xOfYear = (y: Year) => (y - YEARS[0]) * SPACING;
const AXIS_LENGTH = xOfYear(YEARS[YEARS.length - 1] as Year) + SPACING;

/** Позиция события на оси: год + доля по месяцу (если месяц указан). */
function eventPosition(e: WarEvent, indexInYear: number): [number, number, number] {
  const year = yearOf(e.date) ?? YEARS[0];
  const month = Number(e.date.slice(5, 7)) || 1;
  return [xOfYear(year) + ((month - 1) / 12) * SPACING, 1 + (indexInYear % 3) * 0.6, 0];
}

/** Подпись года: текст на 2D-холсте → текстура спрайта (без DOM-оверлеев и внешних шрифтов). */
function YearLabel({ year, active }: { year: Year; active: boolean }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = '500 56px "IBM Plex Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = active ? C.ivory : C.meta;
      ctx.fillText(String(year), 128, 48);
    }
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [year, active]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position={[0, -0.75, 0]} scale={[1.2, 0.45, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  );
}

function CameraRig({ year, reduced }: { year: Year; reduced: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [year, invalidate]);
  useFrame((state, delta) => {
    const target = xOfYear(year);
    const cam = state.camera;
    cam.position.x = reduced ? target : MathUtils.damp(cam.position.x, target, 4, delta);
    cam.lookAt(cam.position.x, 0.4, 0);
    // frameloop="demand": кадры идут, только пока камера не доехала
    if (Math.abs(cam.position.x - target) > 0.001) state.invalidate();
  });
  return null;
}

const pointer = (on: boolean) => () => {
  document.body.style.cursor = on ? 'pointer' : '';
};

interface TimelineCanvasProps {
  events: readonly WarEvent[];
  year: Year;
  selectedId: string | null;
  reduced: boolean;
  isFirst: boolean;
  isLast: boolean;
  onYear: (year: Year) => void;
  onStep: (dir: -1 | 1) => void;
  onSelect: (id: string) => void;
}

/** Пространственная хронология (React Three Fiber). Ленивый чанк: three не попадает в основной бандл. */
export default function TimelineCanvas({
  events,
  year,
  selectedId,
  reduced,
  isFirst,
  isLast,
  onYear,
  onStep,
  onSelect,
}: TimelineCanvasProps) {
  const stage = useRef<HTMLDivElement>(null);
  const onStepRef = useRef(onStep);
  const lastWheel = useRef(0);

  useEffect(() => {
    onStepRef.current = onStep;
  });

  // Обычное колесо прокручивает страницу. Годы листают Shift+колесо и горизонтальный жест тачпада;
  // только их перехватываем (passive: false), чтобы не сдвигалась страница и Lenis.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const delta = e.shiftKey ? e.deltaY || e.deltaX : e.deltaX;
      if (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      e.stopPropagation();
      if (Math.abs(delta) < 4 || e.timeStamp - lastWheel.current < 300) return;
      lastWheel.current = e.timeStamp;
      onStepRef.current(delta > 0 ? 1 : -1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Курсор-«рука» не должен остаться на body после ухода со страницы
  useEffect(() => pointer(false), []);

  const byYear = new Map<Year, number>();
  const nodes = events.flatMap((e) => {
    const y = yearOf(e.date);
    if (y === null) return [];
    const i = byYear.get(y) ?? 0;
    byYear.set(y, i + 1);
    return [{ event: e, position: eventPosition(e, i) }];
  });

  return (
    <div ref={stage} className={styles.stage}>
      <div
        className={styles.canvas}
        role="img"
        aria-label={`Пространственная хронология 1939–1945, выбран ${year} год. Те же события — в ленте ниже.`}
      >
        <Canvas
          frameloop="demand"
          dpr={[1, 2]}
          camera={{ position: [xOfYear(year), 2.2, 7], fov: 45 }}
          gl={{ antialias: true, powerPreference: 'low-power' }}
        >
          <color attach="background" args={[C.black]} />
          <fog attach="fog" args={[C.black, 7, 22]} />
          <ambientLight intensity={0.7} />
          <directionalLight position={[4, 6, 5]} intensity={1.2} />
          <CameraRig year={year} reduced={reduced} />

          <gridHelper
            args={[AXIS_LENGTH + 24, (AXIS_LENGTH + 24) / 2, C.line, C.charcoal]}
            position={[AXIS_LENGTH / 2 - SPACING / 2, -1.2, 0]}
          />

          {/* Световая ось времени */}
          <mesh position={[AXIS_LENGTH / 2 - SPACING / 2, 0, 0]}>
            <boxGeometry args={[AXIS_LENGTH, 0.035, 0.035]} />
            <meshBasicMaterial color={C.ivory} transparent opacity={0.55} />
          </mesh>

          {YEARS.map((y) => {
            const active = y === year;
            return (
              <group key={y} position={[xOfYear(y), 0, 0]}>
                <mesh
                  onClick={(e) => {
                    e.stopPropagation();
                    onYear(y);
                  }}
                  onPointerOver={pointer(true)}
                  onPointerOut={pointer(false)}
                  scale={active ? 1.5 : 1}
                >
                  <octahedronGeometry args={[0.26]} />
                  <meshStandardMaterial
                    color={active ? C.ivory : C.line}
                    emissive={active ? C.ivory : C.military}
                    emissiveIntensity={active ? 0.35 : 0.15}
                    flatShading
                  />
                </mesh>
                <YearLabel year={y} active={active} />
              </group>
            );
          })}

          {nodes.map(({ event, position }) => {
            const selected = event.id === selectedId;
            return (
              <group key={event.id} position={position}>
                {/* Тонкая стойка от узла к оси */}
                <mesh position={[0, -position[1] / 2, 0]}>
                  <boxGeometry args={[0.012, position[1], 0.012]} />
                  <meshBasicMaterial color={C.line} />
                </mesh>
                <mesh
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(event.id);
                  }}
                  onPointerOver={pointer(true)}
                  onPointerOut={pointer(false)}
                  scale={selected ? 1.4 : 1}
                >
                  <sphereGeometry args={[0.14, 24, 16]} />
                  <meshStandardMaterial
                    color={selected ? C.ivory : C.military}
                    emissive={selected ? C.ivory : C.military}
                    emissiveIntensity={selected ? 0.4 : 0.2}
                  />
                </mesh>
              </group>
            );
          })}
        </Canvas>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className={styles.control}
          onClick={() => onStep(-1)}
          disabled={isFirst}
        >
          Предыдущий год
        </button>
        <p className={styles.current} aria-hidden="true">
          {year}
        </p>
        <button
          type="button"
          className={styles.control}
          onClick={() => onStep(1)}
          disabled={isLast}
        >
          Следующий год
        </button>
      </div>
      <p className={styles.hint}>Shift + колесо мыши или жест влево-вправо — смена года</p>
    </div>
  );
}
