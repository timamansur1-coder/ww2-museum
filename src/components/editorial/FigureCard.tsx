import { useId } from 'react';
import type { MediaItem, Person, Source } from '../../types/history';
import { MediaFigure } from '../ui/MediaFigure';
import { SourceRef } from '../ui/SourceRef';
import styles from './editorial.module.css';

interface FigureCardProps {
  person: Person;
  /** Подпись раздела, например «Политические лидеры» */
  categoryLabel: string;
  /** Источники записи, уже найденные в реестре */
  sources: readonly Source[];
  /** Портрет из реестра медиа (с лицензией и атрибуцией); без него — плейсхолдер */
  photo?: MediaItem | undefined;
}

/**
 * Нейтральная энциклопедическая справка о личности («Личности»). Не мемориальная:
 * в одном шаблоне — и лидеры антигитлеровской коалиции, и лидеры стран «Оси».
 */
export function FigureCard({ person, categoryLabel, sources, photo }: FigureCardProps) {
  const nameId = useId();
  return (
    <div className={styles.figureFrame}>
      <article aria-labelledby={nameId} className={styles.figureCard}>
        <div className={styles.figurePortrait}>
          {photo ? (
            <MediaFigure media={photo} />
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
    </div>
  );
}
