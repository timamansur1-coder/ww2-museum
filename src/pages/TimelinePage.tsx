import { lazy, Suspense, useState } from 'react';
import { content } from '../data';
import { SceneBoundary } from '../features/motion/SceneBoundary';
import { useMotion } from '../features/motion/MotionProvider';
import { Timeline2D } from '../features/timeline/Timeline2D';
import styles from '../features/timeline/Timeline.module.css';
import {
  resolveMode,
  useTimelineState,
  type TimelineMode,
} from '../features/timeline/timelineState';
import { SourcesPanel } from '../components/ui/SourcesPanel';
import { pickSources, selectPublished } from '../utils/contentSelectors';

const TimelineCanvas = lazy(() => import('../features/timeline/TimelineCanvas'));

const PUBLISHED = selectPublished(content);
const SOURCES = pickSources(
  PUBLISHED.sources,
  PUBLISHED.events.flatMap((e) => e.sources),
);
const HAS_WEBGL2 = typeof WebGL2RenderingContext !== 'undefined';

const MODES: readonly { id: TimelineMode; label: string }[] = [
  { id: '3d', label: '3D-пространство' },
  { id: '2d', label: '2D-лента' },
];

export default function TimelinePage() {
  const { reduced } = useMotion();
  const t = useTimelineState(PUBLISHED.events);
  const [preferred, setPreferred] = useState<TimelineMode | null>(null);
  const mode = resolveMode(preferred, { reduced, webgl: HAS_WEBGL2 });

  return (
    <div className={`page ${styles.page}`} data-mode={mode}>
      <header className={styles.head}>
        <h1>Хронология</h1>
        <p className={styles.lead}>
          Ось времени 1939–1945: выберите год, чтобы увидеть его события. Пространственный вид и
          лента показывают одно и то же.
        </p>
      </header>

      <div className={styles.modes} role="group" aria-label="Вид хронологии">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={styles.mode}
            aria-pressed={mode === m.id}
            disabled={m.id === '3d' && !HAS_WEBGL2}
            onClick={() => setPreferred(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
      {!HAS_WEBGL2 ? (
        <p className={styles.note}>Браузер не поддерживает WebGL: хронология показана лентой.</p>
      ) : (
        reduced &&
        preferred === null && (
          <p className={styles.note}>
            В системе включено уменьшение движения, поэтому хронология показана лентой.
          </p>
        )
      )}

      {mode === '3d' && (
        <SceneBoundary
          fallback={
            <p className={styles.note} role="status">
              Пространственный вид не запустился. Хронология показана лентой ниже.
            </p>
          }
        >
          <Suspense
            fallback={
              <p className={styles.note} role="status">
                Загрузка пространственного вида…
              </p>
            }
          >
            <TimelineCanvas
              events={PUBLISHED.events}
              year={t.year}
              selectedId={t.eventId}
              reduced={reduced}
              isFirst={t.isFirst}
              isLast={t.isLast}
              onYear={t.setYear}
              onStep={t.step}
              onSelect={t.select}
            />
          </Suspense>
        </SceneBoundary>
      )}

      <Timeline2D
        year={t.year}
        yearEvents={t.yearEvents}
        selected={t.selected}
        empty={PUBLISHED.events.length === 0}
        sources={PUBLISHED.sources}
        onYear={t.setYear}
        onSelect={t.select}
      />
      <SourcesPanel sources={SOURCES} />
    </div>
  );
}
