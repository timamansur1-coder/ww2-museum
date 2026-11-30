import type { Source } from '../../types/history';
import styles from './ui.module.css';

/** Ссылка на запись реестра источников. Видна всегда, но не спорит с текстом (раздел 6.7). */
export function SourceRef({ source }: { source: Source }) {
  const label = `${source.publisher}. ${source.title}`;
  return (
    <span className={styles.sourceRef}>
      <span className={styles.sourceLabel}>Источник:</span>{' '}
      {source.url ? (
        <a href={source.url} target="_blank" rel="noopener noreferrer">
          <cite>{label}</cite>
          <span className="visually-hidden"> (откроется в новой вкладке)</span>
        </a>
      ) : (
        <cite>{label}</cite>
      )}
    </span>
  );
}
