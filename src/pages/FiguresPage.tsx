import { useSearchParams } from 'react-router';
import { FigureCard } from '../components/editorial/FigureCard';
import { content } from '../data';
import type { Person, Source } from '../types/history';
import { selectPublished } from '../utils/contentSelectors';
import styles from './FiguresPage.module.css';

const PUBLISHED = selectPublished(content);

const CATEGORIES: readonly { id: Person['category']; label: string }[] = [
  { id: 'leaders', label: 'Политические лидеры' },
  { id: 'commanders', label: 'Военачальники' },
  { id: 'heroes-and-science', label: 'Герои фронта и учёные' },
];
const TABS = [{ id: 'all', label: 'Все личности' } as const, ...CATEGORIES];
const LABELS = new Map(CATEGORIES.map((c) => [c.id, c.label]));

/** «Личности»: справки из реестра people с фильтром по разделу (?category=). */
export default function FiguresPage() {
  const [params, setParams] = useSearchParams();
  const category = CATEGORIES.find((c) => c.id === params.get('category'))?.id ?? 'all';
  const visible = PUBLISHED.people.filter((p) => category === 'all' || p.category === category);

  // «Все личности» — адрес без параметра; ?category=all тоже читается как «все»
  const choose = (id: (typeof TABS)[number]['id']) =>
    setParams(id === 'all' ? {} : { category: id }, { replace: true, preventScrollReset: true });

  return (
    <div className={`page ${styles.page}`}>
      <header className={styles.head}>
        <h1>Личности</h1>
        <p className={styles.lead}>
          Главы государств, военачальники, герои фронта и учёные. Годы жизни и роли — по указанным
          источникам, без оценок.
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
    </div>
  );
}
