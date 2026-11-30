import type { ReactNode } from 'react';
import type { Source } from '../../types/history';
import { SourceRef } from '../ui/SourceRef';
import styles from './editorial.module.css';

export interface TimelineMiniItem {
  id: string;
  /** Машиночитаемая дата для <time>: YYYY-MM-DD, YYYY-MM или YYYY */
  dateTime: string;
  /** Дата так, как её читает посетитель: «16 июля 1945» */
  dateLabel: string;
  title: string;
  text?: ReactNode;
  source: Source;
}

interface TimelineMiniProps {
  label: string;
  items: readonly TimelineMiniItem[];
}

/** Компактная вертикальная хронология (зал «Ядерный проект»). */
export function TimelineMini({ label, items }: TimelineMiniProps) {
  if (items.length === 0) {
    return (
      <p className={styles.timelineEmpty} role="note" aria-label={label}>
        События хронологии ещё не опубликованы: они появятся после проверки по источникам.
      </p>
    );
  }
  return (
    <ol aria-label={label} className={styles.timeline}>
      {items.map((item) => (
        <li key={item.id} className={styles.timelineItem}>
          <time dateTime={item.dateTime} className={styles.timelineDate}>
            {item.dateLabel}
          </time>
          <p className={styles.timelineTitle}>{item.title}</p>
          {item.text !== undefined && <div className={styles.timelineText}>{item.text}</div>}
          <SourceRef source={item.source} />
        </li>
      ))}
    </ol>
  );
}
