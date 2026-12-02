import { MediaFigure } from '../components/ui/MediaFigure';
import { mediaById } from '../data/media';
import { content } from '../data';
import { pickSources, selectPublished } from '../utils/contentSelectors';
import { HallLayout, type HallChapter } from './HallLayout';

// В зале пока только фотографии: их хранилище — единственный источник страницы
const SOURCES = pickSources(selectPublished(content).sources, ['wikimedia-commons']);

// Структура зала — PROJECT_MASTER_PLAN.md, 5.4. Без scroll-сцен, частиц и эффектов (план 6.6, F-HOL-4).
// Терминология — строго по USHMM / Яд Вашем (F-HOL-3). Аннотации описывают устройство глав, не историю.
const CHAPTERS: HallChapter[] = [
  {
    id: 'what',
    title: 'Что такое Холокост',
    summary: 'Определение и терминология — по материалам USHMM и Яд Вашем.',
  },
  {
    id: 'ideology',
    title: 'Идеология и законы',
    summary: 'Глава об идеологии и законодательстве — по документам и источникам.',
  },
  { id: 'ghettos', title: 'Гетто', summary: 'Глава о гетто — по документам и свидетельствам.' },
  {
    id: 'shootings',
    title: 'Массовые расстрелы',
    summary: 'Глава о массовых расстрелах — сдержанно и только по источникам.',
  },
  {
    id: 'camps',
    title: 'Лагеря смерти',
    summary: 'Глава о лагерях смерти — сдержанно и только по источникам.',
    content: <MediaFigure media={mediaById('holocaust-auschwitz-gate')} />,
  },
  {
    id: 'resistance',
    title: 'Сопротивление',
    summary: 'Глава о сопротивлении — по документам и свидетельствам.',
  },
  {
    id: 'righteous',
    title: 'Праведники народов мира',
    summary: 'Глава о спасавших — по базе Яд Вашем.',
  },
  { id: 'liberation', title: 'Освобождение', summary: 'Глава об освобождении лагерей.' },
  {
    id: 'civilians',
    title: 'Гражданское население в годы войны',
    summary: 'Судьба мирных жителей: оккупация, депортации, блокады и бомбардировки.',
  },
  {
    id: 'memory',
    title: 'Память',
    summary: 'Мемориалы, архивы и сохранение свидетельств.',
    content: <MediaFigure media={mediaById('holocaust-berlin-memorial')} />,
  },
];

export default function HolocaustPage() {
  return (
    <HallLayout
      title="Холокост и гражданское население"
      lead={
        <p>
          Зал памяти. Здесь нет анимаций и звуков: только текст, документы и имена — в спокойном
          ритме.
        </p>
      }
      chapters={CHAPTERS}
      sources={SOURCES}
      quiet
    />
  );
}
