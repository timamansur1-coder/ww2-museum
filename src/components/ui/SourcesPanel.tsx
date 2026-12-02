import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { useHashScroll } from '../../features/motion/useHashScroll';
import type { Source } from '../../types/history';
import styles from './ui.module.css';

const KIND_LABELS: Record<Source['kind'], string> = {
  archive: 'Архив',
  document: 'Документ',
  book: 'Научное издание',
  database: 'База данных',
  memoir: 'Мемуары',
  'official-report': 'Официальная сводка',
  museum: 'Музей',
  encyclopedia: 'Справочник',
};

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(`${iso}T00:00:00`),
  );

/**
 * «Источники и архивные ссылки» внизу страницы (вместо отдельного /archive).
 * Ссылка SourceRef (#source-<id>) раскрывает блок, прокручивает к записи и подсвечивает её.
 */
export function SourcesPanel({ sources }: { sources: readonly Source[] }) {
  const details = useRef<HTMLDetailsElement>(null);
  const { hash } = useLocation();
  const target = hash.startsWith('#source-') ? decodeURIComponent(hash.slice(1)) : null;

  // Раскрыть до прокрутки: эффект объявлен раньше useHashScroll и выполняется первым,
  // иначе цель внутри закрытого <details> не имеет размеров и прокрутка уходит мимо
  useEffect(() => {
    const el = details.current;
    if (el && target && el.querySelector(`[id="${CSS.escape(target)}"]`)) el.open = true;
  }, [target]);
  useHashScroll('#source-');

  if (sources.length === 0) return null;
  return (
    <details ref={details} id="sources" className={styles.sources}>
      <summary className={styles.sourcesSummary}>
        Источники и архивные ссылки <span className={styles.sourcesCount}>{sources.length}</span>
      </summary>
      <p className={styles.sourcesNote}>
        Нет источника — нет факта. Каждое утверждение на странице опирается на одну из записей ниже;
        у изображений автор и лицензия указаны в подписи.
      </p>
      <ul className={styles.sourcesList}>
        {sources.map((s) => (
          <li
            key={s.id}
            id={`source-${s.id}`}
            className={styles.sourceItem}
            data-highlight={target === `source-${s.id}`}
          >
            <p className="label">{KIND_LABELS[s.kind]}</p>
            <p className={styles.sourceTitle}>
              <cite>{s.title}</cite>
            </p>
            <p className={styles.sourceMeta}>
              {s.publisher}
              {s.reference && ` · ${s.reference}`}
              {s.license && ` · Лицензия: ${s.license}`} · Проверено: {formatDate(s.accessedAt)}
            </p>
            {s.url && (
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                Открыть первоисточник
                <span className="visually-hidden"> (откроется в новой вкладке)</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
