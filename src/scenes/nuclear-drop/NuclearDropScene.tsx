import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from 'react';
import { Button } from '../../components/ui/Button';
import { useMotion } from '../../features/motion/MotionProvider';
import { SceneBoundary } from '../../features/motion/SceneBoundary';
import { useScene } from '../../features/motion/useScene';
import { hasWebGL, ThreeFailed } from '../webgl';
import { CLOUD_LAYERS, PlaneArt } from './art';
import styles from './NuclearDropScene.module.css';
import { buildNuclearDrop, NUCLEAR_DROP_ID } from './timeline';

// three и @react-three/fiber — только в этом ленивом чанке
const loadDrop3D = () => import('./NuclearDrop3D');
const NuclearDrop3D = lazy(loadDrop3D);

// Тексты сцены — нейтральное описание экспозиции, без новых исторических утверждений.
// Даты — из задания владельца (Этап 2); источники — в главах «Хиросима» и «Нагасаки» зала.
const TEXT = {
  dates: '6 и 9 августа 1945',
  title: 'Атомная эра',
  note: 'Зал «Ядерный проект»: от открытия деления ядра и Манхэттенского проекта до атомных бомбардировок Хиросимы и Нагасаки и начала ядерной эпохи.',
  description:
    'Вступительная сцена зала «Ядерный проект». Условная графика тонкими чертёжными линиями: силуэт четырёхмоторного бомбардировщика с инверсионным следом, пунктирная траектория падения, одна вспышка, грибовидное облако и кольцо ударной волны над схемой земли. В браузерах с WebGL вместо чертежа показан объёмный условный архитектурный макет города в дельте реки: шесть рукавов с каменными набережными и мостами, Т-образный мост у развилки, здание с куполом на берегу, малоэтажные кварталы с черепичными крышами, парковые террасы на островах. Над макетом пролетает силуэт четырёхмоторного самолёта без опознавательных знаков, по пунктиру падает объект; одна мягкая вспышка отбрасывает тени от крыш и мостов, по воде и кварталам расходится фронт ударной волны с пылью, поднимается большое облако. Когда фронт проходит центр, часть малоэтажных крыш вокруг эпицентра оседает и теряет ровный строй, здание с куполом остаётся стоять; в этих кварталах появляются очаги тления и шлейфы дыма, сносимые ветром; людей на макете нет. Изображение символическое и не воспроизводит фотографии.',
  cta: 'Войти в зал «Ядерный проект»',
};

interface FrameProps {
  variant: 'animated' | 'static';
  ref?: Ref<HTMLElement>;
  /** Ленивый 3D-слой (только анимированный вариант) */
  three?: { running: boolean; narrow: boolean } | undefined;
  /** Будет 3D: чертёж скрыт с первого кадра, до загрузки — тёмный фон */
  dark?: boolean;
  /** 3D не поднялось или потерян контекст WebGL: вернуть чертёж */
  onFail?: () => void;
}

/** Разметка сцены. По умолчанию CSS рисует статичный кадр 4; анимацию задаёт таймлайн. */
function NuclearDropFrame({ variant, ref, three, dark, onFail }: FrameProps) {
  const titleId = useId();
  const [ready, setReady] = useState(false);
  return (
    <section
      ref={ref}
      className={`${styles.scene} ${styles[variant]}`}
      aria-labelledby={titleId}
      data-scene={NUCLEAR_DROP_ID}
      data-variant={variant}
    >
      <p className="visually-hidden">{TEXT.description}</p>
      <div
        className={`${styles.stage} ${dark ? styles.dark : ''} ${ready ? styles.three : ''}`}
        aria-hidden="true"
      >
        <div className={styles.grid} data-part="grid">
          <span className={styles.stamp}>Условная схема · не фотография</span>
        </div>
        <div className={styles.ground} data-part="ground">
          <svg viewBox="0 0 1200 300" preserveAspectRatio="none" className={styles.svg}>
            <path d="M0 1H1200" />
            <path d="M600 -400L-600 300M600 -400L0 300M600 -400L300 300M600 -400L900 300M600 -400L1200 300M600 -400L1800 300" />
            <path d="M0 40H1200M0 95H1200M0 170H1200" />
            <path d="M380 70h90v40h-90zM640 55h60v70h-60zM760 120h130v45H760zM180 150h110v50H180z" />
          </svg>
        </div>
        <div className={styles.planeTrack} data-part="plane">
          <div className={styles.planeBody}>
            <div className={styles.contrail} data-part="contrail" />
            <PlaneArt className={styles.plane} />
          </div>
        </div>
        <div className={styles.trajectory} data-part="trajectory" />
        <div className={styles.object} data-part="object" />
        {CLOUD_LAYERS.map((layer, i) => (
          <div
            key={i}
            className={styles.cloud}
            data-part={`cloud-${i}`}
            style={
              {
                '--bottom': layer.bottom,
                '--w': layer.width,
                '--h': layer.height,
              } as CSSProperties
            }
          >
            <svg viewBox={layer.viewBox} preserveAspectRatio="xMidYMax meet" className={styles.svg}>
              <path d={layer.outline} className={styles.cloudOutline} />
              <path d={layer.detail} />
            </svg>
          </div>
        ))}
        <div className={styles.ring} data-part="ring">
          <svg viewBox="0 0 600 100" preserveAspectRatio="none" className={styles.svg}>
            <ellipse cx="300" cy="50" rx="298" ry="48" />
            <ellipse cx="300" cy="50" rx="270" ry="40" className={styles.ringInner} />
          </svg>
        </div>
        <div className={styles.flash} data-part="flash" />
        {three && onFail && (
          // Сбой WebGL или загрузки чанка не трогает сцену: возвращается чертёж
          <SceneBoundary fallback={<ThreeFailed onFail={onFail} />}>
            <Suspense fallback={null}>
              <NuclearDrop3D
                running={three.running}
                narrow={three.narrow}
                onReady={() => setReady(true)}
                onFail={onFail}
              />
            </Suspense>
          </SceneBoundary>
        )}
        {/* Затемнение под титром — и над 3D-холстом */}
        <div className={styles.dim} data-part="dim" />
      </div>
      <div className={styles.caption} data-part="caption">
        <p className={styles.dates}>{TEXT.dates}</p>
        <h2 id={titleId} className={styles.title}>
          {TEXT.title}
        </h2>
        <p className={styles.note}>{TEXT.note}</p>
        <Button to="/nuclear" variant="secondary">
          {TEXT.cta}
        </Button>
      </div>
    </section>
  );
}

/**
 * Сцена «Атомная эра» на главной (D2-01). При аппаратном WebGL2 — 3D-макет (Этап 5.6),
 * иначе и при reduced motion — чертёж. Таймлайн один и тот же: он ведёт и титр, и 3D.
 */
export function NuclearDropScene() {
  const { reduced, lenis } = useMotion();
  const scope = useRef<HTMLElement>(null);
  useScene(NUCLEAR_DROP_ID, scope, () => {
    if (scope.current) return buildNuclearDrop(scope.current, lenis);
  });
  // Модуль грузится сразу, монтируется за экран до секции; кадры — только пока секция на экране
  const [three, setThree] = useState<{ running: boolean; narrow: boolean }>();
  const [failed, setFailed] = useState(false);
  const use3D = !reduced && !failed && hasWebGL();
  useEffect(() => {
    const el = scope.current;
    if (!use3D || !el) return;
    loadDrop3D().catch(() => setFailed(true));
    const narrow = () => window.innerWidth < 700;
    let onScreen = false;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting)
          setThree((prev) => prev ?? { running: onScreen, narrow: narrow() });
      },
      { rootMargin: '100% 0px' },
    );
    const visible = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting;
      setThree((prev) => (prev ? { running: onScreen, narrow: narrow() } : prev));
    });
    near.observe(el);
    visible.observe(el);
    return () => {
      near.disconnect();
      visible.disconnect();
    };
  }, [use3D]);
  return (
    <NuclearDropFrame
      ref={scope}
      variant={reduced ? 'static' : 'animated'}
      three={use3D ? three : undefined}
      dark={use3D}
      onFail={() => setFailed(true)}
    />
  );
}

/** Статичный кадр 4 с титром кадра 5: для reduced motion и для SceneBoundary. */
export function NuclearDropFallback() {
  return <NuclearDropFrame variant="static" />;
}
