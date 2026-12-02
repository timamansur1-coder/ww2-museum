import { MediaFigure } from '../components/ui/MediaFigure';
import { mediaById } from '../data/media';
import { NameWall } from '../components/memorial/NameWall';
import { HallLayout, type HallChapter } from './HallLayout';
import styles from './HallLayout.module.css';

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
