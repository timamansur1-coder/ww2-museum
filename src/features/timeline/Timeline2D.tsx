import { useRef, type KeyboardEvent } from 'react';
import { formatDateRange } from '../../utils/formatDate';
import { SourceRef } from '../../components/ui/SourceRef';
import type { Source, WarEvent } from '../../types/history';
import { YEARS, type Year } from './timelineState';
import styles from './Timeline.module.css';

interface Timeline2DProps {
  year: Year;
  yearEvents: readonly WarEvent[];
  selected: WarEvent | null;
  /** Опубликованных событий нет вовсе (а не только в этом году) */
  empty: boolean;
  sources: readonly Source[];
  onYear: (year: Year) => void;
  onSelect: (id: string | null) => void;
}

const tabId = (y: Year) => `timeline-year-${y}`;

/** Доступная 2D-хронология: шкала годов (паттерн tabs), события года и карточка события. */
export function Timeline2D({
  year,
  yearEvents,
  selected,
  empty,
  sources,
  onYear,
  onSelect,
}: Timeline2DProps) {
  const list = useRef<HTMLDivElement>(null);

  // Стрелки, Home и End сразу выбирают год и переносят на него фокус (automatic activation)
  const onKeyDown = (e: KeyboardEvent) => {
    const i = YEARS.indexOf(year);
    const next = {
      ArrowLeft: i - 1,
      ArrowRight: i + 1,
      Home: 0,
      End: YEARS.length - 1,
    }[e.key];
    const target = next === undefined ? undefined : YEARS[next];
    if (target === undefined) return;
    e.preventDefault();
    onYear(target);
    list.current?.querySelector<HTMLElement>(`#${tabId(target)}`)?.focus();
  };

  return (
    <div className={styles.ribbon}>
      <div
        ref={list}
        role="tablist"
        aria-label="Годы войны"
        className={styles.years}
        onKeyDown={onKeyDown}
      >
        {YEARS.map((y) => (
          <button
            key={y}
            id={tabId(y)}
            type="button"
            role="tab"
            aria-selected={y === year}
            aria-controls="timeline-panel"
            tabIndex={y === year ? 0 : -1}
            className={styles.year}
            onClick={() => onYear(y)}
          >
            {y}
          </button>
        ))}
      </div>

      <div
        id="timeline-panel"
        role="tabpanel"
        aria-labelledby={tabId(year)}
        className={styles.panel}
      >
        <section aria-labelledby="timeline-list-title">
          <h2 id="timeline-list-title" className={styles.h2}>
            События {year} года
          </h2>
          {yearEvents.length === 0 ? (
            <p className={styles.empty}>
              {empty
                ? 'События хронологии ещё не опубликованы: каждое появится на шкале после проверки по источникам.'
                : `Опубликованных событий за ${year} год пока нет.`}
            </p>
          ) : (
            <ol className={styles.list}>
              {yearEvents.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    className={styles.item}
                    aria-pressed={e.id === selected?.id}
                    onClick={() => onSelect(e.id === selected?.id ? null : e.id)}
                  >
                    <span className="label">{formatDateRange(e.date, e.endDate)}</span>
                    <span>{e.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div aria-live="polite">
          {selected && (
            <article className={styles.detail} aria-labelledby="timeline-event-title">
              <p className="label">{formatDateRange(selected.date, selected.endDate)}</p>
              <h2 id="timeline-event-title" className={styles.h2}>
                {selected.title}
              </h2>
              {selected.location && <p className={styles.meta}>{selected.location.label}</p>}
              <p>{selected.summary}</p>
              {selected.sources.map((id) => {
                const source = sources.find((s) => s.id === id);
                return source && <SourceRef key={id} source={source} />;
              })}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
