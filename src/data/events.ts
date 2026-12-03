import type { WarEvent } from '../types/history';
import { campaignEvents } from './campaigns';

// Все записи сверены владельцем по docs/F4-01-source-check.md и опубликованы (F4-02).
// Даты и формулировки — по процитированным страницам источников (таблица сверки в отчёте F4-01).
// Координаты — точка названного в событии места (город, атолл, залив, побережье) для карты,
// а не линия фронта.

const base = { datePrecision: 'day', verified: true } as const;

const otherEvents: WarEvent[] = [
  // ——— Европа ———
  {
    ...base,
    mediaIds: [],
    id: 'invasion-of-poland',
    date: '1939-09-01',
    title: 'Нападение Германии на Польшу',
    summary:
      'Германия напала на Польшу. 3 сентября Великобритания и Франция объявили Германии войну; 17 сентября СССР вторгся в Польшу с востока.',
    section: 'war',
    theater: 'europe',
    location: { lon: 21.01, lat: 52.23, label: 'Польша (Варшава)' },
    sources: ['ushmm-invasion-of-poland'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'dunkirk-evacuation',
    date: '1940-05-26',
    endDate: '1940-06-03',
    title: 'Эвакуация из Дюнкерка',
    summary:
      '26 мая командующему британскими экспедиционными силами приказано эвакуировать войска через Дюнкерк; к 3 июня войска союзников вывезены с побережья в Англию.',
    section: 'war',
    theater: 'europe',
    location: { lon: 2.38, lat: 51.03, label: 'Дюнкерк' },
    sources: ['nam-defeat-west'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'fall-of-france',
    date: '1940-06-22',
    title: 'Перемирие Франции с Германией',
    summary:
      'Франция подписала перемирие с Германией: северная половина страны оккупирована, на юге установлен коллаборационистский режим со столицей в Виши.',
    section: 'war',
    theater: 'europe',
    location: { lon: 2.35, lat: 48.86, label: 'Франция (Париж)' },
    sources: ['ushmm-ww2-in-depth', 'ushmm-ww2-key-dates'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'surrender-reims',
    date: '1945-05-07',
    title: 'Капитуляция Германии в Реймсе',
    summary: 'Германия безоговорочно капитулировала перед западными союзниками в Реймсе.',
    section: 'war',
    theater: 'europe',
    location: { lon: 4.03, lat: 49.26, label: 'Реймс' },
    sources: ['ushmm-ww2-in-depth'],
  },
  // ——— Восточный фронт ———
  {
    ...base,
    mediaIds: [],
    id: 'invasion-of-ussr',
    date: '1941-06-22',
    title: 'Нападение Германии на СССР',
    summary: 'Под кодовым названием «Барбаросса» нацистская Германия напала на Советский Союз.',
    section: 'war',
    theater: 'eastern-front',
    location: { lon: 23.69, lat: 52.1, label: 'Западная граница СССР (Брест)' },
    sources: ['ushmm-invasion-of-ussr'],
  },
  {
    ...base,
    datePrecision: 'month',
    mediaIds: [],
    id: 'siege-of-leningrad',
    date: '1941-09',
    title: 'Начало блокады Ленинграда',
    summary:
      'Германские войска быстро заняли Прибалтику и вместе с финскими войсками к сентябрю 1941 года осадили Ленинград.',
    section: 'war',
    theater: 'eastern-front',
    location: { lon: 30.32, lat: 59.94, label: 'Ленинград (ныне Санкт-Петербург)' },
    sources: ['ushmm-ww2-key-dates'],
  },
  {
    ...base,
    mediaIds: ['holocaust-auschwitz-gate'],
    id: 'auschwitz-liberation',
    date: '1945-01-27',
    title: 'Освобождение Освенцима',
    summary:
      'Солдаты 60-й армии 1-го Украинского фронта открыли ворота лагеря Аушвиц (Освенцим); в лагере оставались несколько тысяч узников.',
    section: 'holocaust',
    theater: 'eastern-front',
    location: { lon: 19.2, lat: 50.03, label: 'Освенцим (Польша)' },
    sources: ['auschwitz-museum-liberation', 'ushmm-liberation'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'surrender-karlshorst',
    date: '1945-05-08',
    title: 'Капитуляция Германии в Карлсхорсте',
    summary:
      'Г. К. Жуков от имени Верховного Главнокомандования принял капитуляцию Германии в Карлсхорсте (Берлин). БСЭ датирует её 8 мая 1945 года, энциклопедия USHMM — 9 мая.',
    section: 'war',
    theater: 'eastern-front',
    location: { lon: 13.53, lat: 52.49, label: 'Берлин-Карлсхорст' },
    sources: ['bse-zhukov', 'ushmm-ww2-in-depth'],
  },
  // ——— Африка ———
  {
    ...base,
    mediaIds: [],
    id: 'el-alamein',
    date: '1942-10-23',
    endDate: '1942-11-04',
    title: 'Второе сражение при Эль-Аламейне',
    summary:
      'Сражение у западной границы Египта. 8-й британской армией командовал генерал-лейтенант Б. Монтгомери.',
    section: 'war',
    theater: 'africa',
    location: { lon: 28.95, lat: 30.83, label: 'Эль-Аламейн' },
    sources: ['nam-el-alamein'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'north-africa-landings',
    date: '1942-11-08',
    title: 'Высадка союзников в Алжире и Марокко',
    summary: 'Высадка союзников на побережье Алжира и Марокко.',
    section: 'war',
    theater: 'africa',
    location: { lon: 3.06, lat: 36.75, label: 'Побережье Алжира' },
    sources: ['nam-el-alamein'],
  },
  // ——— Тихий океан ———
  {
    ...base,
    mediaIds: [],
    id: 'pearl-harbor',
    date: '1941-12-07',
    title: 'Нападение на Перл-Харбор',
    summary:
      'Нападение Японии на Перл-Харбор. В Национальном архиве США хранится первый машинописный проект военного обращения президента Ф. Д. Рузвельта.',
    section: 'war',
    theater: 'pacific',
    location: { lon: -157.95, lat: 21.36, label: 'Перл-Харбор (Гавайи)' },
    sources: ['nara-day-of-infamy'],
  },
  {
    ...base,
    mediaIds: ['nuclear-hiroshima-cloud'],
    id: 'hiroshima',
    date: '1945-08-06',
    title: 'Атомная бомбардировка Хиросимы',
    summary: 'США сбросили атомную бомбу на город Хиросима.',
    section: 'nuclear',
    theater: 'pacific',
    location: { lon: 132.46, lat: 34.39, label: 'Хиросима' },
    sources: ['ahf-hiroshima-nagasaki'],
  },
  {
    ...base,
    mediaIds: ['nuclear-nagasaki-cloud'],
    id: 'nagasaki',
    date: '1945-08-09',
    title: 'Атомная бомбардировка Нагасаки',
    summary: 'Вторая атомная бомба сброшена на Нагасаки.',
    section: 'nuclear',
    theater: 'pacific',
    location: { lon: 129.87, lat: 32.75, label: 'Нагасаки' },
    sources: ['ahf-hiroshima-nagasaki'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'surrender-of-japan',
    date: '1945-09-02',
    title: 'Капитуляция Японии',
    summary: 'Акт о капитуляции Японии подписан на борту «Миссури» в Токийском заливе.',
    section: 'war',
    theater: 'pacific',
    location: { lon: 139.77, lat: 35.35, label: 'Токийский залив' },
    sources: ['nara-surrender-of-japan', 'ushmm-ww2-in-depth'],
  },
];

/** Все события по дате начала: кампании сцены + остальные. */
export const events: WarEvent[] = [...campaignEvents, ...otherEvents].sort((a, b) =>
  a.date.localeCompare(b.date),
);
