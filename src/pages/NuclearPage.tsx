import { MediaFigure } from '../components/ui/MediaFigure';
import { mediaById } from '../data/media';
import { TimelineMini } from '../components/editorial/TimelineMini';
import { content } from '../data';
import { pickSources, selectPublished } from '../utils/contentSelectors';
import { HallLayout, type HallChapter } from './HallLayout';

// В зале пока только фотографии: их хранилище — единственный источник страницы
const SOURCES = pickSources(selectPublished(content).sources, ['wikimedia-commons']);

// Структура зала — PROJECT_MASTER_PLAN.md, 5.3. Аннотации описывают устройство глав, не историю.
const CHAPTERS: HallChapter[] = [
  {
    id: 'fission',
    title: 'Открытие деления ядра',
    summary: 'Научные предпосылки атомного оружия — по публикациям и архивам.',
  },
  {
    id: 'letter',
    title: 'Письмо Эйнштейна–Силарда',
    summary: 'Глава о письме и его роли; текст будет опираться на архивный документ.',
  },
  {
    id: 'manhattan',
    title: 'Манхэттенский проект: люди и объекты',
    summary: 'Участники проекта и его основные объекты.',
  },
  {
    id: 'trinity',
    title: 'Trinity',
    summary: 'Глава об испытании Trinity.',
    content: <MediaFigure media={mediaById('nuclear-trinity')} />,
  },
  {
    id: 'hiroshima',
    title: 'Хиросима',
    summary: 'События и последствия для людей — сдержанно и только по источникам.',
    content: <MediaFigure media={mediaById('nuclear-hiroshima-cloud')} />,
  },
  {
    id: 'nagasaki',
    title: 'Нагасаки',
    summary: 'События и последствия для людей — сдержанно и только по источникам.',
  },
  {
    id: 'surrender',
    title: 'Капитуляция Японии',
    summary: 'Глава о завершении войны на Тихом океане.',
  },
  {
    id: 'atomic-age',
    title: 'Начало ядерной эпохи и советский атомный проект',
    summary: 'Глава о начале ядерной эпохи, включая советский атомный проект.',
  },
  {
    id: 'memory',
    title: 'Память и уроки',
    summary: 'Мемориалы, свидетельства и уроки ядерной эпохи.',
    content: <MediaFigure media={mediaById('nuclear-genbaku-dome')} />,
  },
];

export default function NuclearPage() {
  return (
    <HallLayout
      title="Ядерный проект"
      lead={<p>Холодный, технический зал: девять глав о создании и применении атомного оружия.</p>}
      chapters={CHAPTERS}
      sources={SOURCES}
      aside={{
        title: 'Хронология проекта',
        content: <TimelineMini label="Хронология ядерного проекта" items={[]} />,
      }}
    />
  );
}
