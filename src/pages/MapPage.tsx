import { lazy, Suspense, useMemo } from 'react';
import { Link } from 'react-router';
import { SourceRef } from '../components/ui/SourceRef';
import { MediaFigure } from '../components/ui/MediaFigure';
import { SourcesPanel } from '../components/ui/SourcesPanel';
import { content } from '../data';
import { mediaById } from '../data/media';
import { flagUrl, hallLink, HOLDERS } from '../features/map/atlas';
import {
  FIRST_MONTH,
  hasLocation,
  LAST_MONTH,
  monthIso,
  SLICES,
  useAtlasState,
} from '../features/map/mapState';
import { useMotion } from '../features/motion/MotionProvider';
import type { WarEvent } from '../types/history';
import { pickSources, selectPublished } from '../utils/contentSelectors';
import { formatDateRange } from '../utils/formatDate';
import styles from './MapPage.module.css';

const MapCanvas = lazy(() => import('../features/map/MapCanvas'));

const PUBLISHED = selectPublished(content);
const EVENTS = PUBLISHED.events;
const SOURCES = pickSources(PUBLISHED.sources, [
  ...EVENTS.flatMap((e) => e.sources),
  'wikimedia-commons',
]);
// MapLibre 5+ работает только на WebGL2; без него карта заменяется списком
const HAS_WEBGL2 = typeof WebGL2RenderingContext !== 'undefined';

const monthLabel = (i: number) => formatDateRange(monthIso(i));
const HALL_TITLES: Record<WarEvent['section'], string> = {
  war: 'Война 1939–1945',
  nuclear: 'Ядерный проект',
  holocaust: 'Холокост',
  kyrgyzstan: 'Кыргызстан',
};
const hallOf = (href: string) => href.slice(1).split('#')[0] as WarEvent['section'];

const deg = (v: number, pos: string, neg: string) =>
  `${Math.abs(v).toFixed(2)}° ${v >= 0 ? pos : neg}`;

function EventCard({ event }: { event: WarEvent }) {
  const media = event.mediaIds[0];
  const hall = hallLink(event);
  return (
    <article className={styles.card} aria-labelledby="map-event-title">
      {media ? (
        <MediaFigure media={mediaById(media)} />
      ) : (
        // Отдельного снимка нет: картографическая заглушка с датой и координатами
        <div className={styles.placeholder} aria-hidden="true">
          <span>{formatDateRange(event.date, event.endDate)}</span>
          {event.location && (
            <span>
              {deg(event.location.lat, 'с. ш.', 'ю. ш.')},{' '}
              {deg(event.location.lon, 'в. д.', 'з. д.')}
            </span>
          )}
        </div>
      )}
      <p className="label">{formatDateRange(event.date, event.endDate)}</p>
      <h2 id="map-event-title" className={styles.h2}>
        {event.title}
      </h2>
      {event.location && <p className={styles.meta}>{event.location.label}</p>}
      <p>{event.summary}</p>
      {event.sources.map((id) => {
        const source = PUBLISHED.sources.find((s) => s.id === id);
        return source && <SourceRef key={id} source={source} />;
      })}
      <p className={styles.hall}>
        <Link to={hall}>
          Перейти в зал<span className="visually-hidden"> «{HALL_TITLES[hallOf(hall)]}»</span> →
        </Link>
      </p>
    </article>
  );
}

export default function MapPage() {
  const { reduced } = useMotion();
  const atlas = useAtlasState(EVENTS);
  const { month, slice, selected } = atlas;
  const mapped = useMemo(() => EVENTS.filter(hasLocation), []);

  return (
    <div className={`page ${styles.page}`}>
      <header className={styles.head}>
        <h1>Карта и хронология</h1>
        <p className={styles.lead}>
          Атлас 1939–1945: двигайте шкалу времени — меняется схема территорий и появляются события.
          Всё, что отмечено на карте, повторяется в списке под ней.
        </p>
      </header>

      <section className={styles.atlas} aria-label="Атлас 1939–1945">
        <figure className={styles.stage} data-slice={slice.id}>
          <div className={styles.canvas}>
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
                  month={month}
                  sliceId={slice.id}
                  selectedId={selected?.id ?? null}
                  onSelect={atlas.select}
                  reduced={reduced}
                />
              </Suspense>
            ) : (
              <p className={styles.note}>
                Браузер не поддерживает WebGL, поэтому карта не показывается. Все события
                перечислены в списке ниже.
              </p>
            )}
          </div>
          <div className={styles.legend} role="group" aria-labelledby="atlas-legend-title">
            <p className="label" id="atlas-legend-title">
              Территории: {slice.label}
            </p>
            <ul className={styles.holders}>
              {HOLDERS.map((h) => (
                <li key={h.id}>
                  <span className={styles.swatch} style={{ background: h.fill }}>
                    <img src={flagUrl(h)} alt="" />
                  </span>
                  {h.label}
                </li>
              ))}
            </ul>
          </div>
          <figcaption className={styles.legendNote}>
            Схема обобщённая: границы и линии фронта проведены приблизительно и не являются точной
            картой. Закрашены метрополии и подконтрольные территории основных держав; колонии и
            союзники второго плана не показаны. Территория залита цветом державы, на ней — её
            государственный флаг 1939–1945 гг. в приглушённых тонах; мелкие детали гербов
            схематичны. Подложка: Natural Earth, 1:110 млн, общественное достояние.
          </figcaption>
        </figure>

        <div className={styles.scale}>
          <div className={styles.scaleHead}>
            <button
              type="button"
              className={styles.step}
              disabled={atlas.isFirst}
              onClick={() => atlas.step(-1)}
            >
              ← Предыдущее событие
            </button>
            <p className={styles.month} aria-hidden="true">
              {monthLabel(month)}
            </p>
            <button
              type="button"
              className={styles.step}
              disabled={atlas.isLast}
              onClick={() => atlas.step(1)}
            >
              Следующее событие →
            </button>
          </div>
          <label className={styles.range}>
            <span className="visually-hidden">Дата на шкале времени</span>
            <input
              type="range"
              min={FIRST_MONTH}
              max={LAST_MONTH}
              step={1}
              value={month}
              aria-valuetext={monthLabel(month)}
              onChange={(e) => atlas.setMonth(Number(e.target.value))}
            />
          </label>
          <ol className={styles.stages} aria-label="Этапы войны">
            {SLICES.map((s) => (
              <li key={s.id} style={{ left: `${(s.from / LAST_MONTH) * 100}%` }}>
                <button
                  type="button"
                  className={styles.stageButton}
                  aria-pressed={s.id === slice.id}
                  onClick={() => atlas.setMonth(s.from)}
                >
                  {s.short}
                  <span className="visually-hidden">: {s.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className={styles.cardSlot} aria-live="polite">
          {selected && <EventCard event={selected} />}
        </div>
      </section>

      <section aria-labelledby="map-list-title">
        <h2 id="map-list-title" className={styles.h2}>
          События
        </h2>
        <ol className={styles.list}>
          {EVENTS.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className={styles.item}
                aria-pressed={e.id === selected?.id}
                onClick={() => atlas.select(e.id)}
              >
                <span className="label">{formatDateRange(e.date, e.endDate)}</span>
                <span>{e.title}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <SourcesPanel sources={SOURCES} />
    </div>
  );
}
