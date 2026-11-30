import { useId, type ReactNode } from 'react';
import type { Source } from '../../types/history';
import { SourceRef } from '../ui/SourceRef';
import styles from './editorial.module.css';

interface FactBoxProps {
  /** Короткая подпись врезки, она же её доступное имя */
  label: string;
  /** Крупная цифра или диапазон, например «70–85 млн» — только из источника */
  figure?: ReactNode;
  children: ReactNode;
  /** Минимум один источник: нет источника — нет факта */
  sources: readonly [Source, ...Source[]];
  /** Расхождения между источниками */
  note?: string;
}

/** Врезка с важным фактом или диапазоном цифр (раздел 6.7 плана). */
export function FactBox({ label, figure, children, sources, note }: FactBoxProps) {
  const labelId = useId();
  return (
    <aside aria-labelledby={labelId} className={styles.factBox}>
      <p id={labelId} className="label">
        {label}
      </p>
      {figure !== undefined && <p className={styles.factFigure}>{figure}</p>}
      <div className={styles.factText}>{children}</div>
      {note !== undefined && (
        <p className={styles.factNote}>
          <span className={styles.factNoteLabel}>Расхождения в источниках:</span> {note}
        </p>
      )}
      <ul className={styles.sourceList}>
        {sources.map((source) => (
          <li key={source.id}>
            <SourceRef source={source} />
          </li>
        ))}
      </ul>
    </aside>
  );
}
