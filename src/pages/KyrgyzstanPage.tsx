import { Link } from 'react-router';
import { FigureCard } from '../components/editorial/FigureCard';
import { MediaFigure } from '../components/ui/MediaFigure';
import { content } from '../data';
import type { Person } from '../types/history';
import { pickSources, selectPublished } from '../utils/contentSelectors';
import { mediaById } from '../data/media';
import { NameWall } from '../components/memorial/NameWall';
import { HallLayout, type HallChapter } from './HallLayout';
import styles from './HallLayout.module.css';

const PUBLISHED = selectPublished(content);
const PEOPLE = PUBLISHED.people.filter((p) => p.halls?.includes('kyrgyzstan'));
// Источники справок и фото зала
const SOURCES = pickSources(PUBLISHED.sources, [
  ...PEOPLE.flatMap((p) => p.sources),
  'wikimedia-commons',
]);

// Глава «Герои Советского Союза» — по званию в роли; остальные (тыл, эвакуация) — в своих главах
const isHero = (p: Person) => p.role.includes('Герой Советского Союза');

const cards = (people: readonly Person[]) => (
  <>
    <ul className={styles.people}>
      {people.map((p) => (
        <li key={p.id}>
          <FigureCard
            person={p}
            categoryLabel="Кыргызстан в годы войны"
            sources={pickSources(PUBLISHED.sources, p.sources)}
            photo={PUBLISHED.media.find((m) => m.id === p.mediaIds[0])}
          />
        </li>
      ))}
    </ul>
    <p>
      <Link to="/figures?category=kyrgyzstan">Все личности Кыргызстана в разделе «Личности»</Link>
    </p>
  </>
);

// Структура зала — PROJECT_MASTER_PLAN.md, 5.5. Аннотации описывают устройство глав, не историю.
// Каждая цифра и каждое имя — только из указанного источника (F-KG-3, F-KG-4).
const CHAPTERS: HallChapter[] = [
  {
    id: 'mobilization',
    title: 'Мобилизация и фронт',
    summary: 'Глава о мобилизации и участии в боях — по архивным данным.',
  },
  {
    id: 'heroes',
    title: 'Герои Советского Союза',
    summary: 'Карточки героев: даты, награды, краткая биография и источник у каждой.',
    content: cards(PEOPLE.filter(isHero)),
  },
  {
    id: 'stories',
    title: 'Истории фронтовиков',
    summary: 'Письма и воспоминания — с указанием архива или публикации.',
  },
  {
    id: 'home-front',
    title: 'Труд в тылу',
    summary: 'Глава о работе тыла — по документам и источникам.',
  },
  {
    id: 'evacuation',
    title: 'Эвакуация предприятий и населения',
    summary: 'Глава об эвакуации — по архивным данным.',
    content: cards(PEOPLE.filter((p) => !isHero(p))),
  },
  {
    id: 'contribution',
    title: 'Вклад Киргизской ССР',
    summary: 'Итоговая глава; цифры — только с источником и пометкой о расхождениях.',
  },
  {
    id: 'documents',
    title: 'Документы',
    summary: 'Архивные документы с описанием и источником.',
  },
  {
    id: 'memory',
    title: 'Память',
    summary: 'Мемориалы и сохранение памяти.',
    content: (
      <>
        <MediaFigure media={mediaById('kyrgyzstan-victory-square')} />
        <MediaFigure media={mediaById('kyrgyzstan-panfilov-statue')} />
      </>
    ),
  },
];

export default function KyrgyzstanPage() {
  return (
    <HallLayout
      title="Кыргызстан в годы войны"
      lead={<p>Мемориальный зал: стена памяти и восемь глав о фронте, тыле и документах.</p>}
      chapters={CHAPTERS}
      sources={SOURCES}
      intro={
        <section className={styles.memorial} aria-labelledby="memorial-title">
          <h2 id="memorial-title" className={styles.memorialTitle}>
            Стена памяти
          </h2>
          <NameWall label="Имена на стене памяти" names={[]} />
        </section>
      }
    />
  );
}
