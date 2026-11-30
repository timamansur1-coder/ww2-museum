import { Link } from 'react-router';
import { toRoman } from '../editorial/roman';
import styles from './HallsStrip.module.css';

// Аннотации описывают только устройство экспозиции, без исторических утверждений.
const HALLS = [
  {
    to: '/war',
    title: 'Война 1939–1945: основное',
    note: 'Причины, участники, ход войны, решающие сражения и итоги — в семи главах.',
  },
  {
    to: '/nuclear',
    title: 'Ядерный проект',
    note: 'От открытия деления ядра до начала ядерной эпохи — в девяти главах.',
  },
  {
    to: '/holocaust',
    title: 'Холокост и гражданское население',
    note: 'Зал памяти: десять глав, сдержанная подача, без визуальных эффектов.',
  },
  {
    to: '/kyrgyzstan',
    title: 'Кыргызстан в годы войны',
    note: 'Стена памяти, фронт, тыл и документы — в восьми главах.',
  },
] as const;

const TOOLS = [
  { to: '/map', title: 'Интерактивная карта', note: 'События по датам и театрам войны' },
  { to: '/timeline', title: 'Хронология', note: 'Кадры 1939–1945 по порядку' },
] as const;

/** «Залы музея» на главной: четыре опорных зала как кадры киноплёнки + входы в карту и хронологию. */
export function HallsStrip() {
  return (
    <section className={styles.section} aria-labelledby="halls-title">
      <div className={styles.inner}>
        <p className="label">Экспозиция</p>
        <h2 id="halls-title" className={styles.heading}>
          Залы музея
        </h2>
        <ol className={styles.strip}>
          {HALLS.map((hall, i) => (
            <li key={hall.to} className={styles.frame}>
              <span className={styles.number} aria-hidden="true">
                {toRoman(i + 1)}
              </span>
              <h3 className={styles.title}>
                <Link to={hall.to} className={styles.link}>
                  <span className="visually-hidden">Зал {toRoman(i + 1)}: </span>
                  {hall.title}
                </Link>
              </h3>
              <p className={styles.note}>{hall.note}</p>
            </li>
          ))}
        </ol>
        <nav aria-label="Карта и хронология" className={styles.tools}>
          {TOOLS.map((tool) => (
            <Link key={tool.to} to={tool.to} className={styles.tool}>
              <span className={styles.toolTitle}>{tool.title}</span>
              <span className={styles.toolNote}>{tool.note}</span>
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
