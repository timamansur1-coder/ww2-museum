import { useId, useRef, type Ref } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button';
import { campaignEvents } from '../../data/campaigns';
import { useMotion } from '../../features/motion/MotionProvider';
import { useScene } from '../../features/motion/useScene';
import { formatDateRange } from '../../utils/formatDate';
import { ArtDefs, ForegroundArt, InfantryArt, RidgeArt, SkyArt, VehiclesArt } from './art';
import styles from './DecisiveBattlesScene.module.css';
import { buildDecisiveBattles, CAMPAIGNS, DECISIVE_BATTLES_ID } from './timeline';

// События кампаний; в production — только проверенные (как selectPublished)
const PUBLISHED = new Map(
  campaignEvents.filter((e) => !import.meta.env.PROD || e.verified).map((e) => [e.id, e]),
);

const TEXT = {
  title: 'Пять решающих кампаний',
  description:
    'Сцена-заставка главы о решающих сражениях в манере гравюры. У каждой из пяти кампаний свой кадр: заснеженный лес, противотанковые ежи и танки под Москвой; авианосцы и пикирующие бомбардировщики у Мидуэя; заводские руины и разбитый мост в Сталинграде; орудия, окопы и танковый клин под Курском; десантные катера, аэростаты и береговые заграждения в Нормандии. Изображение символическое, без сцен ранений и гибели.',
  more: 'Подробнее — в главе IV «Решающие сражения» зала «Война 1939–1945».',
  cta: 'Перейти в зал «Война 1939–1945»',
};

interface FrameProps {
  variant: 'animated' | 'static';
  ref?: Ref<HTMLElement>;
}

/** CSS по умолчанию — статичная композиция (слои на месте); анимацию задаёт таймлайн. */
function DecisiveBattlesFrame({ variant, ref }: FrameProps) {
  const titleId = useId();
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
      <div className={styles.stage} aria-hidden="true">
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
            <button key={c.id} type="button" className={styles.jump} data-campaign={i}>
              <span className="visually-hidden">Показать кампанию: </span>
              {c.short}
              <span className={styles.mark} data-part={`mark-${i}`} aria-hidden="true" />
            </button>
          ))}
        </nav>
      )}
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
  return <DecisiveBattlesFrame ref={scope} variant={reduced ? 'static' : 'animated'} />;
}

/** Статичная композиция слоёв и текстовый список кампаний: reduced motion и SceneBoundary. */
export function DecisiveBattlesFallback() {
  return <DecisiveBattlesFrame variant="static" />;
}
