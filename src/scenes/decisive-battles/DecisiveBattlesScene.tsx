import { lazy, Suspense, useEffect, useId, useRef, useState, type Ref } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button';
import { campaignEvents } from '../../data/campaigns';
import { useMotion } from '../../features/motion/MotionProvider';
import { SceneBoundary } from '../../features/motion/SceneBoundary';
import { useScene } from '../../features/motion/useScene';
import { formatDateRange } from '../../utils/formatDate';
import { ArtDefs, ForegroundArt, InfantryArt, RidgeArt, SkyArt, VehiclesArt } from './art';
import styles from './DecisiveBattlesScene.module.css';
import { buildDecisiveBattles, CAMPAIGNS, DECISIVE_BATTLES_ID } from './timeline';

// three и @react-three/fiber — только в этом ленивом чанке
const loadDiorama = () => import('./Diorama3D');
const Diorama3D = lazy(loadDiorama);

// События кампаний; в production — только проверенные (как selectPublished)
const PUBLISHED = new Map(
  campaignEvents.filter((e) => !import.meta.env.PROD || e.verified).map((e) => [e.id, e]),
);

const TEXT = {
  title: 'Пять решающих кампаний',
  description:
    'Сцена-заставка главы о решающих сражениях в манере гравюры. У каждой из пяти кампаний свой кадр: заснеженный лес, противотанковые ежи и танки под Москвой; авианосцы и пикирующие бомбардировщики у Мидуэя; заводские руины и разбитый мост в Сталинграде; орудия, окопы и танковый клин под Курском; десантные катера, аэростаты и береговые заграждения в Нормандии. Изображение символическое, без сцен ранений и гибели. В браузерах с WebGL вместо гравюры показана объёмная экспозиция: сначала рельефная карта мира с пятью стрелками-табличками на местах кампаний (стрелку можно нажать, как кнопку переключателя), затем при выборе кампании из-под стола поднимается её отдельная условная диорама — Спасская башня и стена с противотанковыми ежами на заснеженном валу, авианосцы с эскортом и трассами звеньев у кораллового атолла с лагуной, руины мельницы и цеха на террасах берега Волги со стрелами окружения, траншеи, капониры и танки в курской лесостепи, пологий берег с ДОТами, заграждениями и десантными катерами в Нормандии.',
  more: 'Подробнее — в главе IV «Решающие сражения» зала «Война 1939–1945».',
  cta: 'Перейти в зал «Война 1939–1945»',
};

// Стрелки на карте макета: место из реестра событий и табличка «МОСКВА · 1941»
const MARKERS = CAMPAIGNS.map((c) => {
  const e = PUBLISHED.get(c.eventId);
  if (!e?.location) return null;
  return {
    label: `${c.short.toUpperCase()} · ${e.date.slice(0, 4)}`,
    at: [e.location.lon, e.location.lat] as [number, number],
  };
});

// Клик по стрелке на карте — то же, что кнопка переключателя: один путь перехода
const selectCampaign = (i: number) =>
  document
    .querySelector<HTMLButtonElement>(
      `[data-scene="${DECISIVE_BATTLES_ID}"] [data-campaign="${i}"]`,
    )
    ?.click();

/**
 * Аппаратный WebGL2. Проверка typeof WebGL2RenderingContext не годится: в headless-браузере
 * тип есть, а контекст программный (SwiftShader, llvmpipe) — 3D там рисует процессор
 * и тормозит прокрутку, поэтому такие среды, включая e2e, получают 2D-кадр.
 */
let webgl: boolean | undefined;
function hasWebGL() {
  if (webgl === undefined) {
    try {
      const gl = document
        .createElement('canvas')
        .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      const renderer = info ? String(gl?.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      webgl = !!gl && !/swiftshader|llvmpipe|software/i.test(renderer);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

interface FrameProps {
  variant: 'animated' | 'static';
  ref?: Ref<HTMLElement>;
  /** Ленивый 3D-слой поверх SVG-кадра (только анимированный вариант) */
  three?: { running: boolean; narrow: boolean } | undefined;
  /** Будет 3D: SVG скрыт с первого кадра, до загрузки — тёмный фон, без промелькивания гравюры */
  dark?: boolean;
  /** 3D не поднялось (чанк или WebGL): вернуть SVG-кадр */
  onFail?: () => void;
}

/** Запасной кадр границы: сообщает о сбое 3D, сам ничего не рисует */
function Fail({ onFail }: { onFail: (() => void) | undefined }) {
  useEffect(() => onFail?.(), [onFail]);
  return null;
}

/** CSS по умолчанию — статичная композиция (слои на месте); анимацию задаёт таймлайн. */
function DecisiveBattlesFrame({ variant, ref, three, dark, onFail }: FrameProps) {
  const titleId = useId();
  const [ready, setReady] = useState(false);
  return (
    <section
      ref={ref}
      className={`${styles.scene} ${styles[variant]}`}
      aria-labelledby={titleId}
      data-scene={DECISIVE_BATTLES_ID}
      data-variant={variant}
    >
      <p className="visually-hidden">{TEXT.description}</p>
      <ArtDefs />
      <div
        className={`${styles.stage} ${dark ? styles.dark : ''} ${ready ? styles.three : ''}`}
        aria-hidden="true"
      >
        <div className={styles.sky} data-part="sky">
          <SkyArt className={styles.svg} />
        </div>
        <div className={styles.smoke} data-part="smoke" />
        <div className={`${styles.layer} ${styles.ridge}`} data-part="ridge">
          <RidgeArt className={styles.svg} />
        </div>
        <div className={styles.flash} data-part="flash" />
        <div className={`${styles.layer} ${styles.vehicles}`} data-part="vehicles">
          <VehiclesArt className={styles.svg} />
        </div>
        <div className={`${styles.layer} ${styles.infantry}`} data-part="infantry">
          <InfantryArt className={styles.svg} />
        </div>
        <div className={`${styles.layer} ${styles.foreground}`} data-part="foreground">
          <ForegroundArt className={styles.svg} />
        </div>
        {three && (
          // Сбой WebGL или загрузки чанка не трогает сцену: возвращается SVG-кадр
          <SceneBoundary fallback={<Fail onFail={onFail} />}>
            <Suspense fallback={null}>
              <Diorama3D
                markers={MARKERS}
                onSelect={selectCampaign}
                running={three.running}
                narrow={three.narrow}
                onReady={() => setReady(true)}
              />
            </Suspense>
          </SceneBoundary>
        )}
      </div>
      <div className={styles.captions}>
        <h2 id={titleId} className={styles.title} data-part="title">
          {TEXT.title}
        </h2>
        <ol className={styles.slides} aria-label="Кампании">
          {CAMPAIGNS.map((c, i) => {
            const event = PUBLISHED.get(c.eventId);
            return (
              <li key={c.id} className={styles.slide} data-part={`slide-${i}`}>
                <span className={styles.slideNumber}>
                  Кампания {i + 1} из {CAMPAIGNS.length}
                </span>
                <span className={styles.campaign}>{c.name}</span>
                {event && (
                  <>
                    <span className={styles.dates}>
                      {formatDateRange(event.date, event.endDate)}
                    </span>
                    <span className={styles.thesis}>{event.summary}</span>
                  </>
                )}
                <Link
                  className={styles.chapterLink}
                  to={`/war#campaign-${c.id}`}
                  aria-label={`${c.name}: подробнее в зале «Война»`}
                >
                  Подробнее в зале «Война»
                </Link>
              </li>
            );
          })}
        </ol>
        <div className={styles.cta} data-part="cta">
          <p className={styles.more}>{TEXT.more}</p>
          <Button to="/war" variant="secondary">
            {TEXT.cta}
          </Button>
        </div>
      </div>
      {variant === 'animated' && (
        // Переключатель: кнопка прокручивает к середине окна кампании; отметку ведёт таймлайн
        <nav className={styles.switcher} aria-label="Переключатель кампаний">
          {CAMPAIGNS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className={styles.jump}
              data-campaign={i}
              aria-pressed="false"
            >
              <span className="visually-hidden">Показать кампанию: </span>
              {c.short}
              <span className={styles.mark} data-part={`mark-${i}`} aria-hidden="true" />
            </button>
          ))}
        </nav>
      )}
      {variant === 'animated' && <p className="visually-hidden" aria-live="polite" data-live="" />}
    </section>
  );
}

/** Сцена «Решающие сражения» на главной (D2-08). При reduced motion — статичный кадр. */
export function DecisiveBattlesScene() {
  const { reduced, lenis } = useMotion();
  const scope = useRef<HTMLElement>(null);
  useScene(DECISIVE_BATTLES_ID, scope, () => {
    if (scope.current) return buildDecisiveBattles(scope.current, lenis);
  });
  // 3D: нет reduced motion, есть WebGL; модуль грузится за экран до секции,
  // кадры рисуются, только пока секция на экране (дальше модуль не размонтируется — пауза)
  const [three, setThree] = useState<{ running: boolean; narrow: boolean }>();
  const [failed, setFailed] = useState(false);
  const use3D = !reduced && !failed && hasWebGL();
  useEffect(() => {
    const el = scope.current;
    if (!use3D || !el) return;
    // Чанк — сразу, не дожидаясь подхода к секции: к прокрутке до неё он уже в кэше
    loadDiorama().catch(() => setFailed(true));
    const narrow = () => window.innerWidth < 700;
    // Последнее значение видимости: наблюдатели срабатывают в любом порядке,
    // и загрузка не должна стартовать с running: false, если секция уже на экране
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
    <DecisiveBattlesFrame
      ref={scope}
      variant={reduced ? 'static' : 'animated'}
      three={use3D ? three : undefined}
      dark={use3D}
      onFail={() => setFailed(true)}
    />
  );
}

/** Статичная композиция слоёв и текстовый список кампаний: reduced motion и SceneBoundary. */
export function DecisiveBattlesFallback() {
  return <DecisiveBattlesFrame variant="static" />;
}
