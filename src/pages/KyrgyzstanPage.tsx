import { Link } from 'react-router';
import { FactBox } from '../components/editorial/FactBox';
import { FigureCard } from '../components/editorial/FigureCard';
import { Quote } from '../components/editorial/Quote';
import { TimelineMini, type TimelineMiniItem } from '../components/editorial/TimelineMini';
import { MediaFigure } from '../components/ui/MediaFigure';
import { content } from '../data';
import { mediaById } from '../data/media';
import type { Person } from '../types/history';
import { selectPublished, sourceTracker } from '../utils/contentSelectors';
import { HallLayout, type HallChapter } from './HallLayout';
import styles from './HallLayout.module.css';

const PUBLISHED = selectPublished(content);
const { src, used } = sourceTracker(PUBLISHED.sources);
const PEOPLE = PUBLISHED.people.filter((p) => p.halls?.includes('kyrgyzstan'));

// Глава «Герои Советского Союза» — по званию в роли; остальные (тыл, эвакуация) — в своих главах
const isHero = (p: Person) => p.role.includes('Герой Советского Союза');

const card = (p: Person) => (
  <FigureCard
    person={p}
    categoryLabel="Кыргызстан в годы войны"
    sources={p.sources.map(src)}
    photo={PUBLISHED.media.find((m) => m.id === p.mediaIds[0])}
  />
);

const cards = (people: readonly Person[]) => (
  <ul className={styles.people}>
    {people.map((p) => (
      <li key={p.id}>{card(p)}</li>
    ))}
  </ul>
);

const panfilov = PEOPLE.find((p) => p.id === 'panfilov');
const altybasarova = PEOPLE.find((p) => p.id === 'altybasarova');

// Структура зала — PROJECT_MASTER_PLAN.md, 5.5. Каждая цифра — из двух источников с годом
// публикации (CONTENT_GUIDE 4); номера частей — только подтверждённые. Выдержки —
// docs/F5-02-halls-check.md.
const CHAPTERS: HallChapter[] = [
  {
    id: 'mobilization',
    title: 'Мобилизация и воинские части',
    body: (
      <>
        <p>
          В годы войны Киргизская ССР направила в действующую армию более 360 тысяч человек — по
          словам Президента Кыргызской Республики, это четверть населения республики того времени.
          Президент отметил и то, что, по новым исследованиям, на войну из Кыргызстана ушло больше
          людей, чем считалось ранее.
        </p>
        <p>
          316-я стрелковая дивизия была сформирована в июле — августе 1941 года в Алма-Ате в составе
          1073-го, 1075-го и 1077-го стрелковых и 857-го артиллерийского полков; в конце августа она
          вошла в состав 52-й армии Северо-Западного фронта. В поздравлении Президента КР к 80-летию
          Победы она названа дивизией, «сформированной из кыргызстанцев и казахстанцев». Командовал
          дивизией генерал-майор И. В. Панфилов.
        </p>
        <p>
          По данным Большой советской энциклопедии, 16 ноября 1941 года у разъезда Дубосеково под
          Волоколамском бой с танками противника вели 28 бойцов 4-й роты 2-го батальона 1075-го
          стрелкового полка; указом Президиума Верховного Совета СССР от 21 июля 1942 года
          участникам боя присвоено звание Героя Советского Союза. 17 ноября 1941 года дивизия была
          награждена орденом Красного Знамени, 18 ноября получила наименование 8-й гвардейской, 23
          ноября ей присвоено имя И. В. Панфилова.
        </p>
        <p>
          С Киргизской ССР связана и 63-я гвардейская стрелковая дивизия (до января 1943 года —
          136-я): в марте 1943 года на её позиции прибыла делегация республики с подарками.
        </p>
      </>
    ),
    sources: [src('kabar-japarov-2025'), src('spb-kvs-kyrgyzstan'), src('bse-panfilovtsy')],
    mapEventId: 'battle-of-moscow',
    margin: (
      <>
        <FactBox
          label="Ключевые факты: мобилизация"
          figure="более 360 тыс."
          sources={[src('kabar-japarov-2025'), src('spb-kvs-kyrgyzstan')]}
          note="Цифра приведена в поздравлении Президента КР от 8 мая 2025 года и на странице Комитета по внешним связям Санкт-Петербурга (дата публикации на странице не указана). Президент КР отмечает, что, по новым исследованиям, ушедших было больше."
        >
          <p>жителей Киргизской ССР ушли на фронт.</p>
        </FactBox>
        <Quote
          author="Садыр Жапаров, Президент Кыргызской Республики"
          context="поздравление с 80-летием Победы, 8 мая 2025 года"
          source={src('kabar-japarov-2025')}
        >
          <p>Каждый четвёртый житель Кыргызстана сражался против фашистской Германии…</p>
        </Quote>
        {panfilov && card(panfilov)}
      </>
    ),
  },
  {
    id: 'heroes',
    title: 'Герои Советского Союза',
    body: (
      <>
        <p>
          Уроженцы Киргизской ССР воевали на разных фронтах. Ниже — справки о героях, сведения о
          которых подтверждены источниками; у каждой справки — свой список источников. Звание Героя
          Советского Союза лётчику И. Таранчиеву присвоено посмертно Указом Президента СССР от 5 мая
          1991 года.
        </p>
        {cards(PEOPLE.filter((p) => isHero(p) && p.id !== 'panfilov'))}
        <p>
          <Link to="/figures?category=kyrgyzstan">
            Все личности Кыргызстана в разделе «Личности»
          </Link>
        </p>
      </>
    ),
    sources: [src('ussr-decree-up-1906')],
    margin: <MediaFigure media={mediaById('kyrgyzstan-tuleberdiev-monument')} />,
  },
  {
    id: 'home-front',
    title: 'Тыл и промышленность',
    body: (
      <>
        <p>
          Из России, Белоруссии и других республик в Киргизию были эвакуированы промышленные
          предприятия; в короткие сроки были запущены фабрика «Красный швейник», завод «Красный
          металлист» и другие. В годы войны в республике построили и ввели в эксплуатацию
          Кадамжайский сурьмяной и Хайдарканский ртутный комбинаты; для фронта поставлялись пули,
          отлитые из киргизского свинца.
        </p>
        <p>
          Женщины, подростки и старики, оставшиеся в тылу, работали на фабриках и заводах.
          Республика подготовила тысячи военных специалистов — пулемётчиков, миномётчиков, стрелков.
          14 ноября 1942 года Совет народных комиссаров Киргизской ССР издал постановление о
          производстве тёплых вещей.
        </p>
      </>
    ),
    sources: [src('kabar-japarov-2025'), src('spb-kvs-kyrgyzstan')],
    margin: (
      <FactBox
        label="Ключевые факты: помощь Ленинграду"
        figure="52 вагона"
        sources={[src('kabar-japarov-2025'), src('spb-kvs-kyrgyzstan')]}
        note="Комитет по внешним связям Санкт-Петербурга в одном абзаце пишет о 48 вагонах, собранных менее чем за две недели, в другом — о «свыше 52 вагонов» продуктов, собранных в феврале 1942 года."
      >
        <p>продуктов питания отправила Киргизская ССР в блокадный Ленинград в феврале 1942 года.</p>
      </FactBox>
    ),
  },
  {
    id: 'evacuation',
    title: 'Эвакуация и дети блокадного Ленинграда',
    body: (
      <>
        <p>
          Из блокадного Ленинграда в Киргизию эвакуировали более 16 тысяч человек, в том числе около
          3,5 тысячи детей. С 26 августа по 11 сентября 1942 года из Ленинграда и Ленинградской
          области в республику прибыли детские дома — 2-й, 37-й, 63-й и Ораниенбаумский.
        </p>
        <p>
          Секретарь сельсовета в селе Курменты Токтогон Алтыбасарова в 16 лет взяла на попечение 150
          детей, эвакуированных из блокадного Ленинграда.
        </p>
      </>
    ),
    sources: [src('spb-kvs-kyrgyzstan'), src('kabar-japarov-2025'), src('spb-icp-toponymic-2024')],
    margin: (
      <>
        <FactBox
          label="Ключевые факты: эвакуация из Ленинграда"
          figure="более 16 тыс."
          sources={[src('spb-kvs-kyrgyzstan'), src('kabar-japarov-2025')]}
        >
          <p>
            человек, в том числе около 3,5 тыс. детей, эвакуировали из блокадного Ленинграда в
            Киргизию.
          </p>
        </FactBox>
        {altybasarova && card(altybasarova)}
      </>
    ),
  },
  {
    id: 'memory',
    title: 'Память',
    body: (
      <>
        <p>
          Память о войне хранят мемориалы Кыргызстана — площадь Победы и памятник И. В. Панфилову в
          Бишкеке. Имя Героя Советского Союза К. Усенбекова носит Военный институт Вооружённых Сил
          Кыргызской Республики. В 2025 году, к 80-летию Победы, Президент Кыргызской Республики в
          поздравлении назвал по именам героев-земляков — среди них Ч. Тулебердиева, Д. Шопокова, И.
          Таранчиева, Д. Асанова, К. Усенбекова и Т. Алтыбасарову.
        </p>
      </>
    ),
    sources: [src('edu-kg-usenbekov-institute'), src('kabar-japarov-2025')],
    margin: (
      <>
        <MediaFigure media={mediaById('kyrgyzstan-victory-square')} />
        <MediaFigure media={mediaById('kyrgyzstan-panfilov-statue')} />
        <MediaFigure media={mediaById('kyrgyzstan-eternal-flame')} />
      </>
    ),
  },
];

const TIMELINE: TimelineMiniItem[] = [
  {
    id: 'division',
    dateTime: '1941-07',
    dateLabel: 'июль — август 1941',
    title: 'Сформирована 316-я стрелковая дивизия',
    source: src('bse-panfilovtsy'),
  },
  {
    id: 'dubosekovo',
    dateTime: '1941-11-16',
    dateLabel: '16 ноября 1941',
    title: 'Бой у разъезда Дубосеково',
    source: src('bse-panfilovtsy'),
  },
  {
    id: 'guards',
    dateTime: '1941-11-18',
    dateLabel: '18 ноября 1941',
    title: 'Дивизия стала 8-й гвардейской',
    source: src('bse-panfilovtsy'),
  },
  {
    id: 'leningrad-food',
    dateTime: '1942-02',
    dateLabel: 'февраль 1942',
    title: 'Продукты для блокадного Ленинграда',
    source: src('spb-kvs-kyrgyzstan'),
  },
  {
    id: 'orphanages',
    dateTime: '1942-08-26',
    dateLabel: '26 августа — 11 сентября 1942',
    title: 'Прибытие детских домов из Ленинграда',
    source: src('spb-kvs-kyrgyzstan'),
  },
];

// Источники всего, что показано в зале (тексты, врезки, справки), и хранилище фотографий
for (const p of PEOPLE) p.sources.forEach(src);
const SOURCES = [...used(), src('wikimedia-commons')];

export default function KyrgyzstanPage() {
  return (
    <HallLayout
      title="Кыргызстан в годы войны"
      lead={
        <p>
          Мемориальный зал: мобилизация и фронт, Герои Советского Союза, работа тыла, эвакуация и
          память.
        </p>
      }
      chapters={CHAPTERS}
      sources={SOURCES}
      timeline={{
        title: 'Хронология',
        content: <TimelineMini label="Хронология зала «Кыргызстан»" items={TIMELINE} />,
      }}
    />
  );
}
