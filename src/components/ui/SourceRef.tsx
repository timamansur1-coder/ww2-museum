import { Link } from 'react-router';
import type { Source } from '../../types/history';
import styles from './ui.module.css';

/**
 * Ссылка на запись реестра источников (раздел 6.7): ведёт к карточке в /archive,
 * где есть шифр, лицензия и ссылка на первоисточник. Видна всегда, но не спорит с текстом.
 */
export function SourceRef({ source }: { source: Source }) {
  return (
    <span className={styles.sourceRef}>
      <span className={styles.sourceLabel}>Источник:</span>{' '}
      <Link to={`/archive#source-${source.id}`}>
        <cite>{`${source.publisher}. ${source.title}`}</cite>
      </Link>
    </span>
  );
}
