import { useSearchParams } from 'react-router';
import { FigureCard } from '../components/editorial/FigureCard';
import { SourcesPanel } from '../components/ui/SourcesPanel';
import { content } from '../data';
import type { Person, Source } from '../types/history';
import { pickSources, selectPublished } from '../utils/contentSelectors';
import styles from './FiguresPage.module.css';

const PUBLISHED = selectPublished(content);

const CATEGORIES: readonly { id: Person['category']; label: string }[] = [
  { id: 'leaders', label: 'Политические лидеры' },
  { id: 'commanders', label: 'Военачальники' },
  { id: 'heroes-and-science', label: 'Герои и учёные' },
];
// «Кыргызстан» — не раздел, а срез по залу: Панфилов остаётся и среди военачальников
const KYRGYZSTAN = { id: 'kyrgyzstan', label: 'Кыргызстан' } as const;
const TABS = [{ id: 'all', label: 'Все личности' } as const, ...CATEGORIES, KYRGYZSTAN];
const LABELS = new Map(CATEGORIES.map((c) => [c.id, c.label]));

/** «Личности»: справки из реестра people с фильтром по разделу (?category=). */
export default function FiguresPage() {
  const [params, setParams] = useSearchParams();
  const category = TABS.find((c) => c.id === params.get('category'))?.id ?? 'all';
  const visible = PUBLISHED.people.filter((p) =>
    category === 'all'
      ? true
      : category === 'kyrgyzstan'
        ? p.halls?.includes('kyrgyzstan')
        : p.category === category,
  );
  // Источники видимых справок и их портретов
  const sources = pickSources(PUBLISHED.sources, [
    ...visible.flatMap((p) => p.sources),
    ...(visible.some((p) => p.mediaIds.length > 0) ? ['wikimedia-commons'] : []),
  ]);

  // «Все личности» — адрес без параметра; ?category=all тоже читается как «все»
  const choose = (id: (typeof TABS)[number]['id']) =>
    setParams(id === 'all' ? {} : { category: id }, { replace: true, preventScrollReset: true });

  return (
    <div className={`page ${styles.page}`}>
      <header className={styles.head}>
        <h1>Личности</h1>
        <p className={styles.lead}>
          Главы государств, военачальники, герои фронта и тыла, учёные. Годы жизни и роли — по
          указанным источникам, без оценок.
        </p>
      </header>

      <div className={styles.filters} role="group" aria-label="Раздел">
        {TABS.map((c) => (
          <button
            key={c.id}
            type="button"
            className={styles.filter}
            aria-pressed={category === c.id}
            onClick={() => choose(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <p className={styles.count} role="status">
        Биографий: {visible.length}
      </p>

      {visible.length === 0 ? (
        <p className={styles.empty}>
          Биографии этого раздела публикуются после проверки по источникам.
        </p>
      ) : (
        <ul className={styles.grid}>
          {visible.map((p) => {
            const sources = p.sources
              .map((id) => PUBLISHED.sources.find((s) => s.id === id))
              .filter((s): s is Source => s !== undefined);
            return (
              sources.length > 0 && (
                <li key={p.id} id={`figure-${p.id}`}>
                  <FigureCard
                    person={p}
                    categoryLabel={LABELS.get(p.category) ?? ''}
                    sources={sources}
                    photo={PUBLISHED.media.find((m) => m.id === p.mediaIds[0])}
                  />
                </li>
              )
            );
          })}
        </ul>
      )}
      <SourcesPanel sources={sources} />
    </div>
  );
}
