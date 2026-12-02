import { useId } from 'react';
import type { Person, Source } from '../../types/history';
import { Figure } from '../ui/Figure';
import { SourceRef } from '../ui/SourceRef';
import styles from './editorial.module.css';

interface FigureCardProps {
  person: Person;
  /** Подпись раздела, например «Политические лидеры» */
  categoryLabel: string;
  /** Источники записи, уже найденные в реестре */
  sources: readonly Source[];
  /** Фото только с лицензией; без него — плейсхолдер */
  photo?: { src: string; alt: string; width: number; height: number };
}

/**
 * Нейтральная энциклопедическая справка о личности («Личности»). Не мемориальная:
 * в одном шаблоне — и лидеры антигитлеровской коалиции, и лидеры стран «Оси».
 */
export function FigureCard({ person, categoryLabel, sources, photo }: FigureCardProps) {
  const nameId = useId();
  return (
    <article aria-labelledby={nameId} className={styles.figureCard}>
      <div className={styles.figurePortrait}>
        {photo ? (
          <Figure {...photo} />
        ) : (
          <div className={styles.figureNoPhoto} aria-hidden="true">
            <span className="label">Без фотографии</span>
          </div>
        )}
      </div>
      <div>
        <p className={`label ${styles.figureCategory}`}>{categoryLabel}</p>
        <h3 id={nameId} className={styles.figureName}>
          {person.name}
        </h3>
        <p className={styles.figureMeta}>
          {person.years} · {person.country}
        </p>
        <p className={styles.figureMeta}>{person.role}</p>
        <p className={styles.figureBio}>{person.bio}</p>
        <ul className={styles.sourceList}>
          {sources.map((s) => (
            <li key={s.id}>
              <SourceRef source={s} />
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
