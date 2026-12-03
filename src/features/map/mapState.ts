import { useSearchParams } from 'react-router';
import type { WarEvent } from '../../types/history';

export type Theater = NonNullable<WarEvent['theater']>;
export const THEATERS: readonly { id: Theater; label: string }[] = [
  { id: 'europe', label: 'Европа' },
  { id: 'eastern-front', label: 'Восточный фронт' },
  { id: 'africa', label: 'Африка' },
  { id: 'pacific', label: 'Тихий океан' },
];

export type MappedEvent = WarEvent & { location: NonNullable<WarEvent['location']> };
export const hasLocation = (e: WarEvent): e is MappedEvent => e.location !== undefined;

/** Шкала атласа — по месяцам: 0 = сентябрь 1939, последний — сентябрь 1945. */
export const FIRST_MONTH = 0;
export const LAST_MONTH = (1945 - 1939) * 12; // 72 = сентябрь 1945

const clampMonth = (i: number) => Math.min(Math.max(i, FIRST_MONTH), LAST_MONTH);

/** ISO-дата (YYYY, YYYY-MM или YYYY-MM-DD) → номер месяца на шкале. */
export const monthIndex = (iso: string) =>
  clampMonth((Number(iso.slice(0, 4)) - 1939) * 12 + Number(iso.slice(5, 7) || '1') - 9);

/** Номер месяца → YYYY-MM. */
export function monthIso(i: number): string {
  const total = 1939 * 12 + 8 + clampMonth(i);
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/**
 * Срезы схемы территорий (ТЗ 5.3). Между срезами показывается последний наступивший:
 * схема обобщённая, не помесячная.
 */
export const SLICES = [
  {
    id: 's1',
    from: monthIndex('1939-09'),
    short: '1939–1940',
    label: 'Сентябрь 1939 — весна 1940',
  },
  { id: 's2', from: monthIndex('1941-06'), short: '1941', label: 'Июнь — ноябрь 1941' },
  { id: 's3', from: monthIndex('1942-11'), short: '1942–1943', label: 'Ноябрь 1942 — весна 1943' },
  { id: 's4', from: monthIndex('1944-06'), short: '1944', label: 'Июнь 1944 — январь 1945' },
  { id: 's5', from: monthIndex('1945-05'), short: '1945', label: 'Май — сентябрь 1945' },
] as const;
export type Slice = (typeof SLICES)[number];

export const sliceAt = (month: number): Slice =>
  SLICES.findLast((s) => s.from <= month) ?? SLICES[0];

/** Месяц начала и конца события на шкале. */
export const spanOf = (e: WarEvent) => ({
  from: monthIndex(e.date),
  to: monthIndex(e.endDate ?? e.date),
});

/** Последнее из начавшихся к этому месяцу событий (события отсортированы по дате). */
export function currentEvent<T extends WarEvent>(events: readonly T[], month: number): T | null {
  return events.findLast((e) => spanOf(e).from <= month) ?? null;
}

/**
 * Разбор URL. `?event=` главнее всего (ссылки из залов «Показать на карте»), затем `?date=YYYY-MM`,
 * затем `?year=` (старые ссылки /timeline?year=). Мусор игнорируется.
 */
export function readAtlasParams(
  params: URLSearchParams,
  events: readonly WarEvent[],
): { eventId: string | null; month: number } {
  const event = events.find((e) => e.id === params.get('event'));
  if (event) return { eventId: event.id, month: monthIndex(event.date) };
  const date = params.get('date') ?? '';
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(date)) {
    const raw = (Number(date.slice(0, 4)) - 1939) * 12 + Number(date.slice(5)) - 9;
    if (raw >= FIRST_MONTH && raw <= LAST_MONTH) return { eventId: null, month: raw };
  }
  const year = Number(params.get('year'));
  if (year >= 1939 && year <= 1945) return { eventId: null, month: monthIndex(`${year}-01`) };
  return { eventId: null, month: FIRST_MONTH };
}

/** Состояние атласа живёт в URL: дату или событие можно сохранить и отправить ссылкой. */
export function useAtlasState<T extends WarEvent>(events: readonly T[]) {
  const [params, setParams] = useSearchParams();
  const { eventId, month } = readAtlasParams(params, events);
  const selected = events.find((e) => e.id === eventId) ?? currentEvent(events, month);
  const index = selected ? events.indexOf(selected) : -1;

  const write = (patch: { event?: string; date?: string }) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const key of ['event', 'date', 'year', 'period', 'theater']) next.delete(key);
        if (patch.event) next.set('event', patch.event);
        if (patch.date) next.set('date', patch.date);
        return next;
      },
      { replace: true },
    );

  return {
    month,
    slice: sliceAt(month),
    selected,
    isFirst: index <= 0,
    isLast: index === events.length - 1,
    /** Ползунок: дата в URL, карточка — у последнего начавшегося события. */
    setMonth: (i: number) => write({ date: monthIso(i) }),
    select: (id: string) => write({ event: id }),
    step(dir: -1 | 1) {
      const next = events[index + dir];
      if (next) write({ event: next.id });
    },
  };
}
