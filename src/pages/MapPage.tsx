import { lazy, Suspense, useMemo } from 'react';
import { formatDateRange } from '../utils/formatDate';
import { SourceRef } from '../components/ui/SourceRef';
import { SourcesPanel } from '../components/ui/SourcesPanel';
import { content } from '../data';
import { hasLocation, PERIODS, THEATERS, useMapState } from '../features/map/mapState';
import { useMotion } from '../features/motion/MotionProvider';
import { pickSources, selectPublished } from '../utils/contentSelectors';
import styles from './MapPage.module.css';

const MapCanvas = lazy(() => import('../features/map/MapCanvas'));

const PUBLISHED = selectPublished(content);
const EVENTS = PUBLISHED.events;
const SOURCES = pickSources(
  PUBLISHED.sources,
  EVENTS.flatMap((e) => e.sources),
);
// MapLibre 5+ работает только на WebGL2; без него карта заменяется списком
const HAS_WEBGL2 = typeof WebGL2RenderingContext !== 'undefined';

export default function MapPage() {
  const { reduced } = useMotion();
  const map = useMapState(EVENTS);
  const mapped = useMemo(() => map.visible.filter(hasLocation), [map.visible]);
  const selected = map.selected;

  return (
    <div className={`page ${styles.page}`}>
      <header className={styles.head}>
        <h1>Интерактивная карта</h1>
        <p className={styles.lead}>
          Места событий войны 1939–1945 годов. Отбирайте их по этапу войны и театру военных
          действий. Всё, что отмечено на карте, повторяется в списке под ней.
        </p>
      </header>

      <form
        className={styles.filters}
        aria-label="Фильтры карты"
        onSubmit={(e) => e.preventDefault()}
      >
        <label className={styles.field}>
          <span className="label">Период</span>
          <select
            value={map.period ?? ''}
            onChange={(e) =>
              map.setFilters({ period: PERIODS.find((p) => p.id === e.target.value)?.id ?? null })
            }
          >
            <option value="">Все периоды</option>
            {PERIODS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span className="label">Театр военных действий</span>
          <select
            value={map.theater ?? ''}
            onChange={(e) =>
              map.setFilters({ theater: THEATERS.find((t) => t.id === e.target.value)?.id ?? null })
            }
          >
            <option value="">Все театры</option>
            {THEATERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </form>

      <figure className={styles.table}>
        {HAS_WEBGL2 ? (
          <Suspense
            fallback={
              <p className={styles.note} role="status">
                Загрузка карты…
              </p>
            }
          >
            <MapCanvas
              events={mapped}
              selectedId={map.eventId}
              onSelect={map.select}
              reduced={reduced}
            />
          </Suspense>
        ) : (
          <p className={styles.note}>
            Браузер не поддерживает WebGL, поэтому карта не показывается. Все события перечислены в
            списке ниже.
          </p>
        )}
        <figcaption className={styles.credit}>
          Подложка: Natural Earth, масштаб 1:110 млн, общественное достояние. Сетка — через 15°.
        </figcaption>
      </figure>

      <div className={styles.body}>
        <section aria-labelledby="map-list-title">
          <h2 id="map-list-title" className={styles.h2}>
            События
          </h2>
          {map.visible.length === 0 ? (
            <p className={styles.empty}>
              {EVENTS.length === 0
                ? 'События ещё не опубликованы: каждое появится здесь и на карте после проверки по источникам.'
                : 'Под выбранные фильтры событий нет.'}
            </p>
          ) : (
            <ol className={styles.list}>
              {map.visible.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    className={styles.item}
                    aria-pressed={e.id === map.eventId}
                    onClick={() => map.select(e.id === map.eventId ? null : e.id)}
                  >
                    <span className="label">{formatDateRange(e.date, e.endDate)}</span>
                    <span>{e.title}</span>
                    {!e.location && <span className={styles.meta}>без координат</span>}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div aria-live="polite">
          {selected && (
            <article className={styles.detail} aria-labelledby="map-event-title">
              <p className="label">{formatDateRange(selected.date, selected.endDate)}</p>
              <h2 id="map-event-title" className={styles.h2}>
                {selected.title}
              </h2>
              {selected.location && <p className={styles.meta}>{selected.location.label}</p>}
              <p>{selected.summary}</p>
              {selected.sources.map((id) => {
                const source = PUBLISHED.sources.find((s) => s.id === id);
                return source && <SourceRef key={id} source={source} />;
              })}
            </article>
          )}
        </div>
      </div>
      <SourcesPanel sources={SOURCES} />
    </div>
  );
}
