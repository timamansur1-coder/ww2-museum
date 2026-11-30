import { SourceRef } from '../components/ui/SourceRef';
import { content } from '../data';
import { useHashScroll } from '../features/motion/useHashScroll';
import { CAMPAIGNS } from '../scenes/decisive-battles/timeline';
import { selectPublished } from '../utils/contentSelectors';
import { formatDateRange } from '../utils/formatDate';
import { HallLayout, type HallChapter } from './HallLayout';
import styles from './WarPage.module.css';

const PUBLISHED = selectPublished(content);

/** Пять кампаний сцены на главной: якоря /war#campaign-<id>; даты и тезис — из проверенных событий. */
const campaignList = (
  <ol className={styles.campaigns}>
    {CAMPAIGNS.map((c) => {
      const event = PUBLISHED.events.find((e) => e.id === c.eventId);
      return (
        <li key={c.id} id={`campaign-${c.id}`} className={styles.campaign}>
          <h3 className={styles.name}>{c.name}</h3>
          {event ? (
            <>
              <p className={styles.dates}>{formatDateRange(event.date, event.endDate)}</p>
              <p>{event.summary}</p>
              {event.sources.map((id) => {
                const source = PUBLISHED.sources.find((s) => s.id === id);
                return source && <SourceRef key={id} source={source} />;
              })}
            </>
          ) : (
            <p className={styles.pending}>Материалы о кампании проходят проверку по источникам.</p>
          )}
        </li>
      );
    })}
  </ol>
);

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
    />
  );
}
