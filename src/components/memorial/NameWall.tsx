import type { Source } from '../../types/history';
import { SourceRef } from '../ui/SourceRef';
import styles from './memorial.module.css';

export interface NameWallEntry {
  id: string;
  name: string;
  /** Годы жизни текстом, как в источнике */
  years?: string;
}

interface NameWallProps {
  /** Доступное имя списка, например «Имена погибших уроженцев …» */
  label: string;
  names: readonly NameWallEntry[];
  /** Откуда взят список (Книга памяти, база данных и т. п.) */
  source: Source;
}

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
        <p className={styles.empty}>Имена пока не внесены.</p>
      )}
      <SourceRef source={source} />
    </div>
  );
}
