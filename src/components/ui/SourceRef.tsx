import { Link, useLocation } from 'react-router';
import type { Source } from '../../types/history';
import styles from './ui.module.css';

/**
 * Ссылка на запись реестра источников (раздел 6.7): ведёт к блоку «Источники и архивные ссылки»
 * внизу этой же страницы (SourcesPanel), где есть шифр, лицензия и ссылка на первоисточник.
 */
export function SourceRef({ source }: { source: Source }) {
  // Query сохраняется: фильтр /figures?category= или выбранное событие /map?event= не сбрасываются
  const { search } = useLocation();
  return (
    <span className={styles.sourceRef}>
      <span className={styles.sourceLabel}>Источник:</span>{' '}
      <Link to={{ search, hash: `source-${source.id}` }} preventScrollReset>
        <cite>{`${source.publisher}. ${source.title}`}</cite>
      </Link>
    </span>
  );
}
