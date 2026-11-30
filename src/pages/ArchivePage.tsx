import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { content } from '../data';
import styles from '../features/archive/Archive.module.css';
import { KIND_LABELS, SOURCE_TYPES, useArchiveState } from '../features/archive/archiveState';
import { DocumentViewer } from '../features/archive/DocumentViewer';
import { useMotion } from '../features/motion/MotionProvider';
import { selectPublished } from '../utils/contentSelectors';

const SOURCES = selectPublished(content).sources;

/** Правила проверки — пересказ docs/CONTENT_GUIDE.md для посетителя (не исторический текст). */
const METHOD = [
  {
    title: 'Как проверяются факты',
    text: 'Нет источника — нет факта. Каждое утверждение экспозиции опирается на запись этого реестра: архив, научное издание, базу документов. Справочные сайты служат только навигацией к первоисточнику.',
  },
  {
    title: 'Статус проверки',
    text: 'Запись публикуется только после того, как её сверил с источником человек, не являющийся её автором (статус «проверено»). Если источники расходятся, расхождение показывается явно.',
  },
  {
    title: 'Изображения и лицензии',
    text: 'У каждого изображения указаны автор, источник и лицензия. Без лицензии изображение не публикуется; колоризация и ретушь содержания не допускаются.',
  },
] as const;

export default function ArchivePage() {
  const a = useArchiveState(SOURCES);
  const { hash } = useLocation();
  const { lenis, reduced } = useMotion();
  const target = hash.startsWith('#source-') ? hash.slice(1) : null;

  // Переход из зала по ссылке источника: прокрутить к карточке (react-router сам к якорю не ведёт)
  useEffect(() => {
    const el = target ? document.getElementById(target) : null;
    if (!el) return;
    if (lenis.current) lenis.current.scrollTo(el, { offset: -96, immediate: reduced });
    else el.scrollIntoView({ block: 'start' });
  }, [target, lenis, reduced]);

  return (
    <div className={`page ${styles.page}`}>
      <header className={styles.head}>
        <h1>Архив и источники</h1>
        <p className={styles.lead}>
          Реестр документов и изданий, на которые опирается музей. Ссылки «Источник» в залах, на
          карте и в хронологии ведут сюда, к карточке нужной записи.
        </p>
      </header>

      <section aria-labelledby="archive-method-title">
        <h2 id="archive-method-title" className="visually-hidden">
          Методология
        </h2>
        <ul className={styles.method}>
          {METHOD.map((m) => (
            <li key={m.title} className={styles.methodItem}>
              <h3 className={styles.h2}>{m.title}</h3>
              <p>{m.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="archive-registry-title">
        <h2 id="archive-registry-title" className={styles.h2}>
          Реестр источников
        </h2>
        <form
          role="search"
          aria-label="Поиск по реестру"
          className={styles.search}
          onSubmit={(e) => e.preventDefault()}
        >
          <label className={styles.field}>
            <span className="label">Поиск по названию, издателю, шифру</span>
            <input
              type="search"
              value={a.q}
              onChange={(e) => a.setQuery(e.target.value)}
              autoComplete="off"
            />
          </label>
          <label className={styles.field}>
            <span className="label">Тип источника</span>
            <select
              value={a.type ?? ''}
              onChange={(e) =>
                a.setType(SOURCE_TYPES.find((t) => t.id === e.target.value)?.id ?? null)
              }
            >
              <option value="">Все типы</option>
              {SOURCE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
        </form>

        <p className={styles.count} role="status">
          {SOURCES.length === 0 ? 'Записей в реестре: 0' : `Найдено: ${a.visible.length}`}
        </p>

        {a.visible.length === 0 ? (
          <p className={styles.empty}>
            {SOURCES.length === 0
              ? 'Реестр источников находится на этапе верификации: записи появятся здесь после проверки по правилам выше.'
              : 'По запросу ничего не найдено. Измените текст поиска или тип источника.'}
          </p>
        ) : (
          <ul className={styles.list}>
            {a.visible.map((s) => (
              <li
                key={s.id}
                id={`source-${s.id}`}
                className={styles.card}
                data-highlight={target === `source-${s.id}`}
              >
                <p className="label">{KIND_LABELS[s.kind]}</p>
                <h3 className={styles.cardTitle}>{s.title}</h3>
                <p className={styles.cardMeta}>
                  {s.publisher}
                  {s.reference && ` · ${s.reference}`}
                </p>
                <button type="button" className={styles.open} onClick={() => a.openSource(s.id)}>
                  Открыть карточку<span className="visually-hidden">: {s.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {a.open && <DocumentViewer source={a.open} onClose={a.close} />}
    </div>
  );
}
