import { Link } from 'react-router';
import { FactBox } from '../components/editorial/FactBox';
import { MediaFigure } from '../components/ui/MediaFigure';
import { SourceRef } from '../components/ui/SourceRef';
import { content } from '../data';
import { campaignChapters } from '../data/campaignChapters';
import { mediaById } from '../data/media';
import { THEATERS } from '../features/map/mapState';
import { useHashScroll } from '../features/motion/useHashScroll';
import { CAMPAIGNS } from '../scenes/decisive-battles/timeline';
import { pickSources, selectPublished } from '../utils/contentSelectors';
import { formatDateRange } from '../utils/formatDate';
import type { Source, SourceId } from '../types/history';
import { HallLayout, type HallChapter } from './HallLayout';
import styles from './WarPage.module.css';

const PUBLISHED = selectPublished(content);

/** Источник по id; пропажа — ошибка данных, а не тихо исчезнувшая ссылка. */
function source(id: SourceId): Source {
  const found = PUBLISHED.sources.find((s) => s.id === id);
  if (!found) throw new Error(`Нет источника ${id} в реестре`);
  return found;
}

const PARTS = [
  ['background', 'Предпосылки и силы сторон'],
  ['course', 'Ход сражения'],
  ['significance', 'Стратегическое значение'],
] as const;

/**
 * Пять кампаний сцены на главной: якоря /war#campaign-<id>. Даты, театр и название — из
 * проверенного события реестра; очерк и врезка — campaignChapters (F4-03).
 */
const campaignList = (
  <ol className={styles.campaigns}>
    {CAMPAIGNS.map((c) => {
      const event = PUBLISHED.events.find((e) => e.id === c.eventId);
      const chapter = campaignChapters[c.id];
      const headingId = `campaign-${c.id}-title`;
      return (
        <li key={c.id} id={`campaign-${c.id}`} className={styles.campaign}>
          <article aria-labelledby={headingId}>
            <h3 id={headingId} className={styles.name}>
              {event?.title ?? c.name}
            </h3>
            {event && chapter ? (
              <>
                <p className={styles.dates}>
                  {formatDateRange(event.date, event.endDate)}
                  {event.theater && ` · ${THEATERS.find((t) => t.id === event.theater)?.label}`}
                </p>
                {event.mediaIds[0] && <MediaFigure media={mediaById(event.mediaIds[0])} />}
                <p className={styles.lead}>{event.summary}</p>
                {PARTS.map(([key, title]) => (
                  <section key={key} className={styles.part}>
                    <h4 className={styles.partTitle}>{title}</h4>
                    {chapter[key].map((text) => (
                      <p key={text.slice(0, 40)}>{text}</p>
                    ))}
                  </section>
                ))}
                <FactBox
                  label={chapter.fact.label}
                  figure={chapter.fact.figure}
                  sources={[
                    source(chapter.fact.sources[0]),
                    ...chapter.fact.sources.slice(1).map(source),
                  ]}
                >
                  <p>{chapter.fact.text}</p>
                </FactBox>
                <ul className={styles.refs}>
                  {chapter.sources.map((id) => (
                    <li key={id}>
                      <SourceRef source={source(id)} />
                    </li>
                  ))}
                </ul>
                <p className={styles.mapLink}>
                  <Link to={`/map?event=${event.id}`}>Показать на карте</Link>
                </p>
              </>
            ) : (
              <p className={styles.pending}>
                Материалы о кампании проходят проверку по источникам.
              </p>
            )}
          </article>
        </li>
      );
    })}
  </ol>
);

// Источники всего, что показано в зале: очерки, врезки, события кампаний и фото
const SOURCES = pickSources(PUBLISHED.sources, [
  ...Object.values(campaignChapters).flatMap((c) => [...c.sources, ...c.fact.sources]),
  ...CAMPAIGNS.flatMap((c) => PUBLISHED.events.find((e) => e.id === c.eventId)?.sources ?? []),
  'wikimedia-commons',
]);

// Структура зала — PROJECT_MASTER_PLAN.md, 5.2. Аннотации описывают устройство глав, не историю.
const CHAPTERS: HallChapter[] = [
  {
    id: 'causes',
    title: 'Причины',
    summary:
      'Глава о предпосылках войны: документы эпохи и оценки историков с указанием источников.',
  },
  {
    id: 'participants',
    title: 'Участники',
    summary: 'Государства и коалиции, участвовавшие в войне, — с датами по источникам.',
  },
  {
    id: 'course',
    title: 'Ход войны',
    summary: 'Основные этапы войны на всех театрах военных действий.',
  },
  {
    id: 'battles',
    title: 'Решающие сражения',
    summary:
      'Кампании, о которых рассказывает сцена на главной странице, — подробно и с источниками.',
    content: campaignList,
  },
  {
    id: 'people',
    title: 'Главные личности',
    summary: 'Краткие справки о политических и военных деятелях в нейтральном тоне.',
  },
  {
    id: 'end',
    title: 'Окончание',
    summary: 'Завершение войны в Европе и на Тихом океане.',
  },
  {
    id: 'aftermath',
    title: 'Последствия',
    summary: 'Итоги войны; числа приводятся только диапазонами и с указанием источника.',
  },
];

export default function WarPage() {
  useHashScroll();
  return (
    <HallLayout
      title="Война 1939–1945: основное"
      lead={<p>Зал-атлас: семь глав о войне — от её причин до последствий.</p>}
      chapters={CHAPTERS}
      sources={SOURCES}
    />
  );
}
