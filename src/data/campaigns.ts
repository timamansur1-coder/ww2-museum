import type { WarEvent } from '../types/history';

// События пяти решающих кампаний сцены на главной: отдельный модуль, чтобы в основной чанк
// не попадал весь реестр событий. Правила записей — как в events.ts (verified: false до сверки).

const base = { datePrecision: 'day', verified: false } as const;

export const campaignEvents: WarEvent[] = [
  {
    ...base,
    mediaIds: [],
    id: 'battle-of-moscow',
    date: '1941-09-30',
    endDate: '1942-04-20',
    title: 'Битва за Москву',
    summary:
      'Оборонительные бои и контрнаступление советских войск, начатое 5–6 декабря 1941 года на фронте от Калинина до Ельца.',
    section: 'war',
    theater: 'eastern-front',
    location: { lon: 37.62, lat: 55.75, label: 'Москва' },
    sources: ['bse-moscow-battle'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'battle-of-midway',
    date: '1942-06-03',
    endDate: '1942-06-07',
    title: 'Битва за Мидуэй',
    summary:
      'Крупная победа США над императорским флотом Японии: американская авиация поразила японские авианосцы «Акаги», «Кага», «Сорю» и «Хирю».',
    section: 'war',
    theater: 'pacific',
    location: { lon: -177.37, lat: 28.21, label: 'Атолл Мидуэй' },
    sources: ['nww2m-midway'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'battle-of-stalingrad',
    date: '1942-07-17',
    endDate: '1943-02-02',
    title: 'Сталинградская битва',
    summary:
      'Оборонительный период — с 17 июля по 18 ноября 1942 года; наступление советских войск — с 19 ноября 1942 года по 2 февраля 1943 года.',
    section: 'war',
    theater: 'eastern-front',
    location: { lon: 44.52, lat: 48.71, label: 'Сталинград (ныне Волгоград)' },
    sources: ['bse-stalingrad-battle'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'battle-of-kursk',
    date: '1943-07-05',
    endDate: '1943-08-23',
    title: 'Курская битва',
    summary:
      'Оборонительное сражение (5–23 июля) и контрнаступление советских войск (12 июля — 23 августа 1943 года) в районе Курского выступа.',
    section: 'war',
    theater: 'eastern-front',
    location: { lon: 36.19, lat: 51.73, label: 'Курск' },
    sources: ['bse-kursk-battle'],
  },
  {
    ...base,
    mediaIds: [],
    id: 'normandy-landings',
    date: '1944-06-06',
    title: 'Высадка в Нормандии',
    summary:
      'Высадка союзников в Нормандии положила начало операции «Оверлорд» под общим командованием генерала Д. Эйзенхауэра. Пляжи высадки: «Юта», «Омаха», «Голд», «Джуно» и «Сорд».',
    section: 'war',
    theater: 'europe',
    location: { lon: -0.87, lat: 49.37, label: 'Побережье Нормандии' },
    sources: ['ushmm-d-day'],
  },
];
