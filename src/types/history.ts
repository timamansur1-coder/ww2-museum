// Модель исторических данных (PROJECT_MASTER_PLAN.md, раздел 4.7).
// Правило: нет источника — нет факта. Связи проверяет utils/validateContent.ts.

export type SourceId = string;
export type MediaId = string;

export type Section = 'war' | 'nuclear' | 'holocaust' | 'kyrgyzstan';

export interface Source {
  id: SourceId;
  title: string;
  publisher: string;
  url?: string;
  kind:
    | 'archive'
    | 'museum'
    | 'encyclopedia'
    | 'book'
    | 'database'
    | 'document'
    | 'memoir'
    | 'official-report';
  /** Архивный шифр (фонд, опись, дело) или выходные данные издания */
  reference?: string;
  /** Условия использования документа или его копии */
  license?: string;
  /** ISO-дата (YYYY-MM-DD) последней проверки ссылки */
  accessedAt: string;
}

export interface HistoricalFact {
  id: string;
  text: string;
  /** Минимум один источник */
  sources: SourceId[];
  /** false — не публикуется в production */
  verified: boolean;
  /** Расхождения между источниками */
  note?: string;
}

export type DatePrecision = 'day' | 'month' | 'year';

export interface WarEvent {
  id: string;
  /** ISO: YYYY-MM-DD, YYYY-MM или YYYY — в зависимости от datePrecision */
  date: string;
  datePrecision: DatePrecision;
  endDate?: string;
  title: string;
  summary: string;
  section: Section;
  theater?: 'europe' | 'pacific' | 'africa' | 'eastern-front';
  location?: { lon: number; lat: number; label: string };
  mediaIds: MediaId[];
  sources: SourceId[];
  verified: boolean;
}

export interface Person {
  id: string;
  name: string;
  /** Годы жизни текстом, как в источнике */
  years: string;
  /** Страна, которой человек служил в годы войны */
  country: string;
  role: string;
  /** Раздел страницы «Личности» (значение ?category=) */
  category: 'leaders' | 'commanders' | 'heroes-and-science';
  /** Залы, к которым относится личность (вкладка «Кыргызстан» и карточки в зале /kyrgyzstan) */
  halls?: Section[];
  bio: string;
  mediaIds: MediaId[];
  sources: SourceId[];
  verified: boolean;
  awards?: string[];
}

export interface MediaItem {
  id: MediaId;
  src: string;
  alt: string;
  caption: string;
  /** Автор снимка и архив, как на странице файла */
  author: string;
  /** Год или период съёмки */
  year: string;
  sourceId: SourceId;
  /** Лицензия обязательна: без неё изображение не публикуется */
  license: string;
  licenseUrl?: string;
  /** Страница файла (File:…) на Wikimedia Commons */
  pageUrl: string;
  width: number;
  height: number;
}

export interface ContentRegistry {
  sources: Source[];
  facts: HistoricalFact[];
  events: WarEvent[];
  people: Person[];
  media: MediaItem[];
}
