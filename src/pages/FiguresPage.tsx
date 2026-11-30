import { useSearchParams } from 'react-router';
import { HeroCard } from '../components/memorial/HeroCard';
import { content } from '../data';
import type { Person } from '../types/history';
import { selectPublished } from '../utils/contentSelectors';
import styles from './FiguresPage.module.css';

const PUBLISHED = selectPublished(content);

const CATEGORIES: readonly { id: Person['category']; label: string }[] = [
  { id: 'commander', label: 'Военачальники' },
  { id: 'front-hero', label: 'Герои фронта' },
  { id: 'science-politics', label: 'Учёные и политики' },
];

/** «Личности»: биографии из реестра people с фильтром по разделу (?category=). */
export default function FiguresPage() {
  const [params, setParams] = useSearchParams();
  const category = CATEGORIES.find((c) => c.id === params.get('category'))?.id ?? null;
  const visible = PUBLISHED.people.filter((p) => !category || p.category === category);

  const choose = (id: Person['category'] | null) =>
    setParams(id ? { category: id } : {}, { replace: true, preventScrollReset: true });

  return (
    <div className={`page ${styles.page}`}>
      <header className={styles.head}>
        <h1>Личности</h1>
        <p className={styles.lead}>
          Военачальники, герои фронта, учёные и политики. Годы жизни и роли — по указанным
          источникам, без оценок.
        </p>
      </header>

      <div className={styles.filters} role="group" aria-label="Раздел">
        {[{ id: null, label: 'Все' } as const, ...CATEGORIES].map((c) => (
          <button
            key={c.label}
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
          {PUBLISHED.people.length === 0
            ? 'Биографии публикуются после проверки по источникам: каждая появится здесь со ссылкой на источник.'
            : 'Биографии этого раздела проходят проверку по источникам.'}
        </p>
      ) : (
        <ul className={styles.grid}>
          {visible.map((p) => {
            const source = PUBLISHED.sources.find((s) => s.id === p.sources[0]);
            return (
              source && (
                <li key={p.id} id={`figure-${p.id}`}>
                  <HeroCard name={p.name} years={p.years} role={p.role} source={source}>
                    <p>{p.bio}</p>
                  </HeroCard>
                </li>
              )
            );
          })}
        </ul>
      )}
    </div>
  );
}
