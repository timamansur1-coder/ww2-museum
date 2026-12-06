import { Link } from 'react-router';
import { FactBox } from '../components/editorial/FactBox';
import { FigureCard } from '../components/editorial/FigureCard';
import { Quote } from '../components/editorial/Quote';
import { TimelineMini, type TimelineMiniItem } from '../components/editorial/TimelineMini';
import { MediaFigure } from '../components/ui/MediaFigure';
import { SourceRef } from '../components/ui/SourceRef';
import { content } from '../data';
import { campaignChapters } from '../data/campaignChapters';
import { mediaById } from '../data/media';
import { THEATERS } from '../features/map/mapState';
import { useHashScroll } from '../features/motion/useHashScroll';
import { CAMPAIGNS } from '../scenes/decisive-battles/timeline';
import { selectPublished, sourceTracker } from '../utils/contentSelectors';
import { formatDateRange } from '../utils/formatDate';
import { HallLayout, type HallChapter } from './HallLayout';
import hallStyles from './HallLayout.module.css';
import styles from './WarPage.module.css';

const PUBLISHED = selectPublished(content);

// src(id): запись реестра (пропажа — ошибка данных); used() — все показанные источники
const { src, used } = sourceTracker(PUBLISHED.sources);
const source = src;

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

const leaders = PUBLISHED.people.filter((p) => p.category === 'leaders');

// Структура зала — PROJECT_MASTER_PLAN.md, 5.2. Каждое утверждение — из источников главы;
// выдержки — docs/F5-02-halls-check.md. Переводы с английского помечены в цитатах.
const CHAPTERS: HallChapter[] = [
  {
    id: 'causes',
    title: 'Причины',
    body: (
      <>
        <p>
          По оценке Американского мемориального музея Холокоста (USHMM), нацистская Германия и
          императорская Япония развязали Вторую мировую войну, намереваясь добиться своих целей
          военными завоеваниями. В 1936 году Германия и Япония образовали антикоммунистический блок,
          направленный против Советского Союза.
        </p>
        <p>
          23 августа 1939 года нацистская Германия и Советский Союз подписали договор о ненападении
          (его обычно называют пактом Молотова — Риббентропа) и секретный протокол, разделивший
          Восточную Европу между двумя державами. Через неделю, 1 сентября 1939 года, Германия
          напала на Польшу — так началась Вторая мировая война в Европе.
        </p>
      </>
    ),
    sources: [src('ushmm-ww2-in-depth'), src('ushmm-ww2-key-dates'), src('ushmm-invasion-of-ussr')],
    mapEventId: 'invasion-of-poland',
  },
  {
    id: 'participants',
    title: 'Участники: «Ось» и союзники',
    body: (
      <>
        <p>
          Главными партнёрами в союзе, который позднее стали называть «Осью», были Германия, Италия
          и Япония. 27 сентября 1940 года они подписали Тройственный пакт. Позднее к пакту
          присоединились и другие государства: Венгрия — 20 ноября 1940 года, Румыния — 23 ноября
          1940 года, Болгария — 1 марта 1941 года. Финляндия Тройственный пакт не подписывала и
          формального союза с нацистской Германией не заключала.
        </p>
        <p>
          Союзные державы возглавляли Великобритания, Соединённые Штаты и Советский Союз. 1 января
          1942 года союзники официально оформили коалицию, подписав Декларацию Объединённых Наций.
        </p>
      </>
    ),
    sources: [src('ushmm-axis-powers'), src('ushmm-ww2-key-dates')],
    margin: (
      <FactBox
        label="Ключевые факты: Тройственный пакт"
        figure="27 сентября 1940"
        sources={[src('ushmm-axis-powers'), src('ushmm-ww2-key-dates')]}
      >
        <p>Германия, Италия и Япония подписали Тройственный пакт.</p>
      </FactBox>
    ),
  },
  {
    id: 'course',
    title: 'Ход войны',
    body: (
      <>
        <p>
          1 сентября 1939 года германские войска вторглись в Польшу. 3 сентября Великобритания и
          Франция, верные гарантиям польских границ, объявили Германии войну. 17 сентября Советский
          Союз вторгся в Польшу с востока; 29 сентября Германия и СССР разделили Польшу, 6 октября
          прекратили сопротивление последние польские части.
        </p>
        <p>
          9 апреля 1940 года Германия вторглась в Норвегию, 10 мая — в Нидерланды, Бельгию и
          Люксембург. Менее чем за семь недель Германия завоевала Нидерланды, Бельгию и Францию;
          летом 1940 года британские войска были вытеснены из Западной Европы.
        </p>
        <p>
          22 июня 1941 года Германия и её партнёры по «Оси» (кроме Болгарии) напали на Советский
          Союз — операция получила кодовое название «Барбаросса». 6 декабря 1941 года Красная армия
          начала крупное наступление в центре фронта. 7 декабря Япония нанесла внезапный удар с
          воздуха по Пёрл-Харбору; 8 декабря США объявили войну Японии, а 11–13 декабря Германия и
          её партнёры по «Оси» объявили войну США. 8 сентября 1943 года Италия капитулировала перед
          союзниками.
        </p>
      </>
    ),
    sources: [
      src('ushmm-invasion-of-poland'),
      src('nam-defeat-west'),
      src('ushmm-invasion-of-ussr'),
      src('ushmm-ww2-key-dates'),
      src('ushmm-axis-powers'),
      src('nara-day-of-infamy'),
    ],
    mapEventId: 'invasion-of-ussr',
    margin: (
      <Quote
        author="Франклин Д. Рузвельт"
        context="обращение к Конгрессу США, 8 декабря 1941 года; перевод с английского"
        source={src('nara-day-of-infamy')}
      >
        <p>…дата, которая будет жить как день позора…</p>
      </Quote>
    ),
  },
  {
    id: 'battles',
    title: 'Решающие сражения',
    body: campaignList,
  },
  {
    id: 'people',
    title: 'Главные личности',
    body: (
      <>
        <p>
          Политические лидеры государств антигитлеровской коалиции и стран «Оси» — в одном
          нейтральном справочном формате. Справки о военачальниках, героях и учёных — в разделе
          «Личности».
        </p>
        <ul className={hallStyles.people}>
          {leaders.map((p) => (
            <li key={p.id}>
              <FigureCard
                person={p}
                categoryLabel="Политические лидеры"
                sources={p.sources.map(src)}
                photo={PUBLISHED.media.find((m) => m.id === p.mediaIds[0])}
              />
            </li>
          ))}
        </ul>
        <p>
          <Link to="/figures">Все личности</Link>
        </p>
      </>
    ),
  },
  {
    id: 'end',
    title: 'Окончание',
    body: (
      <>
        <p>
          4–11 февраля 1945 года Уинстон Черчилль, Франклин Рузвельт и Иосиф Сталин встретились в
          Ялте. Они договорились о полной денацификации Германии и её разделе на оккупационные зоны;
          Советский Союз подтвердил, что вступит в войну против Японии.
        </p>
        <p>
          7 мая 1945 года Германия безоговорочно капитулировала перед западными союзниками в Реймсе;
          8 мая в Берлине был подписан второй, очень похожий акт о капитуляции. 8 августа Советский
          Союз объявил войну Японии. 14 августа Япония согласилась на безоговорочную капитуляцию, а
          2 сентября 1945 года официально капитулировала — Вторая мировая война завершилась.
        </p>
      </>
    ),
    sources: [src('ushmm-yalta'), src('ushmm-ww2-in-depth'), src('ushmm-ww2-key-dates')],
    mapEventId: 'surrender-karlshorst',
    margin: (
      <FactBox
        label="Ключевые факты: окончание войны"
        figure="2 сентября 1945"
        sources={[src('ushmm-ww2-key-dates'), src('nara-surrender-of-japan')]}
      >
        <p>на борту линкора «Миссури» в Токийском заливе подписан Акт о капитуляции Японии.</p>
      </FactBox>
    ),
  },
  {
    id: 'aftermath',
    title: 'Последствия',
    body: (
      <>
        <p>
          Оценки числа погибших во Второй мировой войне сильно расходятся. USHMM приводит общую
          оценку около 55 млн человек и подчёркивает, что статистика зависит от источников и служит
          лишь ориентиром. National WWII Museum оценивает потери в 15 млн погибших в боях и 45 млн
          погибших мирных жителей и также отмечает, что оценки «сильно различаются».
        </p>
        <p>
          В Ялте союзники договорились о денацификации Германии и её разделе на оккупационные зоны.
          О преследовании и уничтожении европейских евреев рассказывает зал{' '}
          <Link to="/holocaust">«Холокост»</Link>, о создании и применении атомного оружия — зал{' '}
          <Link to="/nuclear">«Ядерный проект»</Link>.
        </p>
      </>
    ),
    sources: [src('ushmm-ww2-in-depth'), src('nww2m-worldwide-deaths'), src('ushmm-yalta')],
    margin: (
      <FactBox
        label="Ключевые факты: потери во Второй мировой войне"
        figure="55–60 млн"
        sources={[src('ushmm-ww2-in-depth'), src('nww2m-worldwide-deaths')]}
        note="USHMM: около 55 млн погибших; National WWII Museum: 15 млн погибших в боях и 45 млн мирных жителей (верхняя граница диапазона, 60 млн, — сумма этих двух оценок музея). Методы подсчёта на страницах не описаны; оба источника указывают, что оценки расходятся."
      >
        <p>человек погибли во Второй мировой войне — по оценкам двух музеев.</p>
      </FactBox>
    ),
  },
];

const TIMELINE: TimelineMiniItem[] = [
  {
    id: 'pact',
    dateTime: '1939-08-23',
    dateLabel: '23 августа 1939',
    title: 'Договор о ненападении между Германией и СССР',
    source: src('ushmm-ww2-key-dates'),
  },
  {
    id: 'poland',
    dateTime: '1939-09-01',
    dateLabel: '1 сентября 1939',
    title: 'Нападение Германии на Польшу',
    source: src('ushmm-invasion-of-poland'),
  },
  {
    id: 'tripartite',
    dateTime: '1940-09-27',
    dateLabel: '27 сентября 1940',
    title: 'Тройственный пакт',
    source: src('ushmm-axis-powers'),
  },
  {
    id: 'barbarossa',
    dateTime: '1941-06-22',
    dateLabel: '22 июня 1941',
    title: 'Нападение на СССР',
    source: src('ushmm-invasion-of-ussr'),
  },
  {
    id: 'pearl-harbor',
    dateTime: '1941-12-07',
    dateLabel: '7 декабря 1941',
    title: 'Удар по Пёрл-Харбору',
    source: src('ushmm-ww2-in-depth'),
  },
  {
    id: 'un-declaration',
    dateTime: '1942-01-01',
    dateLabel: '1 января 1942',
    title: 'Декларация Объединённых Наций',
    source: src('ushmm-axis-powers'),
  },
  {
    id: 'italy',
    dateTime: '1943-09-08',
    dateLabel: '8 сентября 1943',
    title: 'Капитуляция Италии',
    source: src('ushmm-axis-powers'),
  },
  {
    id: 'germany',
    dateTime: '1945-05-08',
    dateLabel: '7–8 мая 1945',
    title: 'Капитуляция Германии',
    source: src('ushmm-ww2-key-dates'),
  },
  {
    id: 'japan',
    dateTime: '1945-09-02',
    dateLabel: '2 сентября 1945',
    title: 'Капитуляция Японии',
    source: src('nara-surrender-of-japan'),
  },
];

// Источники всего, что показано в зале: главы, очерки, врезки, события кампаний и фото
for (const id of [
  ...Object.values(campaignChapters).flatMap((c) => [...c.sources, ...c.fact.sources]),
  ...CAMPAIGNS.flatMap((c) => PUBLISHED.events.find((e) => e.id === c.eventId)?.sources ?? []),
  'wikimedia-commons',
])
  src(id);
const SOURCES = used();

export default function WarPage() {
  useHashScroll();
  return (
    <HallLayout
      title="Война 1939–1945: основное"
      lead={<p>Зал-атлас: от причин войны и решающих сражений до её окончания и последствий.</p>}
      chapters={CHAPTERS}
      sources={SOURCES}
      timeline={{
        title: 'Хронология',
        content: <TimelineMini label="Хронология войны" items={TIMELINE} />,
      }}
    />
  );
}
