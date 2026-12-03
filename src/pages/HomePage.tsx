import { Exhibition, EXHIBITION_ID } from '../components/home/Exhibition';
import { Button } from '../components/ui/Button';
import { FilmGrain } from '../features/motion/FilmGrain';
import { useMotion } from '../features/motion/MotionProvider';
import { SceneBoundary } from '../features/motion/SceneBoundary';
import {
  DecisiveBattlesFallback,
  DecisiveBattlesScene,
} from '../scenes/decisive-battles/DecisiveBattlesScene';
import { NuclearDropFallback, NuclearDropScene } from '../scenes/nuclear-drop/NuclearDropScene';
import styles from './HomePage.module.css';

/**
 * Главная — вход в музей (Этап 5.4): титр, витрина шести разделов, две сцены-заставки
 * (SceneBoundary — место будущих 3D-сцен Этапов 5.5 и 5.6) и финал с выходом в атлас.
 */
export default function HomePage() {
  const { reduced, lenis } = useMotion();

  // «Обзор экспозиции»: плавная прокрутка к витрине (сразу — при reduced motion), фокус — на неё
  const toExhibition = () => {
    const target = document.getElementById(EXHIBITION_ID);
    if (!target) return;
    if (lenis.current) lenis.current.scrollTo(target, { immediate: reduced });
    else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    target.focus({ preventScroll: true });
  };

  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-title">
        <FilmGrain />
        <div className={styles.content}>
          <h1 id="hero-title" className={styles.title}>
            <span className={styles.museum}>World War II — Digital Museum</span>{' '}
            <span className={styles.years}>
              <span className={styles.yearLine}>1939–</span>
              <span className={styles.yearLine}>1945</span>
            </span>
          </h1>
          <p className={styles.prologue}>
            Цифровой музей Второй мировой войны: атлас, залы и личности эпохи. Экспозиция
            рассказывает о войне через документы, фотографии и свидетельства, и каждый факт в ней
            сопровождается ссылкой на проверяемый источник.
          </p>
          <nav aria-label="Начать осмотр" className={styles.entrances}>
            <Button to="/map">Открыть карту и хронологию</Button>
            <Button variant="secondary" onClick={toExhibition}>
              Обзор экспозиции
            </Button>
          </nav>
        </div>
      </section>
      <Exhibition />
      <SceneBoundary fallback={<DecisiveBattlesFallback />}>
        <DecisiveBattlesScene />
      </SceneBoundary>
      <SceneBoundary fallback={<NuclearDropFallback />}>
        <NuclearDropScene />
      </SceneBoundary>
      <section className={styles.finale} aria-labelledby="finale-title">
        <div className={styles.finaleInner}>
          <h2 id="finale-title" className={styles.finaleTitle}>
            Шесть лет войны на одной карте
          </h2>
          <p className={styles.finaleText}>
            Атлас связывает разделы музея: шкала времени ведёт от сентября 1939 года к сентябрю
            1945-го, а каждое событие на карте открывает свой зал.
          </p>
          <Button to="/map">Открыть карту и хронологию</Button>
        </div>
      </section>
    </>
  );
}
