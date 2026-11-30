import type { Source } from '../../types/history';
import { SourceRef } from '../ui/SourceRef';
import styles from './memorial.module.css';

export interface NameWallEntry {
  id: string;
  name: string;
  /** Годы жизни текстом, как в источнике */
  years?: string;
}

/** Нет источника — нет имён: источник обязателен для непустого списка и не нужен для пустого. */
type NameWallProps = {
  /** Доступное имя списка, например «Имена погибших уроженцев …» */
  label: string;
} & (
  | { names: readonly []; source?: undefined }
  | {
      names: readonly [NameWallEntry, ...NameWallEntry[]];
      /** Откуда взят список (Книга памяти, база данных и т. п.) */
      source: Source;
    }
);

/** Стена памяти: обычный список имён, без эффектов. */
export function NameWall({ label, names, source }: NameWallProps) {
  return (
    <div className={styles.wall}>
      {names.length > 0 ? (
        <ul aria-label={label} className={styles.names}>
          {names.map((entry) => (
            <li key={entry.id} className={styles.nameItem}>
              <span className={styles.wallName}>{entry.name}</span>
              {entry.years !== undefined && <span className={styles.wallYears}>{entry.years}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>
          Имена пока не внесены: стена заполняется только по проверенным источникам.
        </p>
      )}
      {source && <SourceRef source={source} />}
    </div>
  );
}
