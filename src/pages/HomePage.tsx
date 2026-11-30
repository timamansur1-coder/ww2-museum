import { HallsStrip } from '../components/home/HallsStrip';
import { Button } from '../components/ui/Button';
import { FilmGrain } from '../features/motion/FilmGrain';
import { SceneBoundary } from '../features/motion/SceneBoundary';
import {
  DecisiveBattlesFallback,
  DecisiveBattlesScene,
} from '../scenes/decisive-battles/DecisiveBattlesScene';
import { NuclearDropFallback, NuclearDropScene } from '../scenes/nuclear-drop/NuclearDropScene';
import styles from './HomePage.module.css';

const ENTRANCES = [
  { to: '/nuclear', label: 'Ядерный проект' },
  { to: '/holocaust', label: 'Холокост' },
  { to: '/kyrgyzstan', label: 'Кыргызстан в годы войны' },
  { to: '/map', label: 'Интерактивная карта' },
] as const;

export default function HomePage() {
  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-title">
        <FilmGrain />
        <div className={styles.content}>
          <p className="label">Цифровой музей</p>
          <h1 id="hero-title" className={styles.title}>
            <span className={styles.kicker}>Вторая мировая война</span>{' '}
            <span className={styles.years}>
              <span className={styles.yearLine}>1939–</span>
              <span className={styles.yearLine}>1945</span>
            </span>
          </h1>
          <div className={styles.prologue}>
            <p>
              Музей рассказывает о Второй мировой войне через документы, фотографии и свидетельства.
              Каждый факт в его залах сопровождается ссылкой на проверяемый источник.
            </p>
          </div>
          <nav aria-label="Входы в залы" className={styles.entrances}>
            <Button to="/war">Зал «Война 1939–1945»</Button>
            {ENTRANCES.map((e) => (
              <Button key={e.to} to={e.to} variant="secondary">
                {e.label}
              </Button>
            ))}
          </nav>
        </div>
      </section>
      <SceneBoundary fallback={<NuclearDropFallback />}>
        <NuclearDropScene />
      </SceneBoundary>
      <SceneBoundary fallback={<DecisiveBattlesFallback />}>
        <DecisiveBattlesScene />
      </SceneBoundary>
      <HallsStrip />
    </>
  );
}
