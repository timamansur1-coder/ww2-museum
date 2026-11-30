import { useId, useRef, type Ref } from 'react';
import { Button } from '../../components/ui/Button';
import { useMotion } from '../../features/motion/MotionProvider';
import { useScene } from '../../features/motion/useScene';
import { ForegroundArt, InfantryArt, RidgeArt, SkyArt, VehiclesArt } from './art';
import styles from './DecisiveBattlesScene.module.css';
import { buildDecisiveBattles, CAMPAIGNS, DECISIVE_BATTLES_ID } from './timeline';

const TEXT = {
  title: 'Решающие сражения',
  description:
    'Сцена-заставка главы о решающих сражениях: условные силуэты неба с самолётами, гряды, техники, пехоты и укреплений переднего плана, по которым сменяются названия пяти кампаний. Изображение символическое, без сцен ранений и гибели.',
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
          {CAMPAIGNS.map((name, i) => (
            <li key={name} className={styles.slide} data-part={`slide-${i}`}>
              <span className={styles.slideNumber}>
                Кампания {i + 1} из {CAMPAIGNS.length}
              </span>
              <span className={styles.campaign}>{name}</span>
            </li>
          ))}
        </ol>
        <div className={styles.cta} data-part="cta">
          <p className={styles.more}>{TEXT.more}</p>
          <Button to="/war" variant="secondary">
            {TEXT.cta}
          </Button>
        </div>
      </div>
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
