import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { WarEvent } from '../../types/history';

export const YEARS = [1939, 1940, 1941, 1942, 1943, 1944, 1945] as const;
export type Year = (typeof YEARS)[number];
export type TimelineMode = '3d' | '2d';

const FIRST = YEARS[0];
const LAST = YEARS[YEARS.length - 1] as Year;

const isYear = (n: number): n is Year => (YEARS as readonly number[]).includes(n);

/** Год события по началу `date` (YYYY…); вне 1939–1945 — null. */
export function yearOf(date: string): Year | null {
  const year = Number(date.slice(0, 4));
  return isYear(year) ? year : null;
}

/** События года в порядке дат (ISO-строки сравниваются как даты). */
export function eventsOfYear<T extends WarEvent>(events: readonly T[], year: Year): T[] {
  return events.filter((e) => yearOf(e.date) === year).sort((a, b) => a.date.localeCompare(b.date));
}

/** Соседний год шкалы; на краях остаётся на месте. */
export function stepYear(year: Year, dir: -1 | 1): Year {
  return YEARS[Math.min(Math.max(YEARS.indexOf(year) + dir, 0), YEARS.length - 1)] ?? year;
}

/** Разбор `?year=&event=`. Без года берётся год события, иначе 1939; событие чужого года сбрасывается. */
export function readTimelineParams(
  params: URLSearchParams,
  events: readonly WarEvent[],
): { year: Year; eventId: string | null } {
  const raw = Number(params.get('year'));
  const event = events.find((e) => e.id === params.get('event'));
  const eventYear = event ? yearOf(event.date) : null;
  const year = isYear(raw) ? raw : (eventYear ?? FIRST);
  return { year, eventId: event && eventYear === year ? event.id : null };
}

/** 2D — при reduced motion или без WebGL2; 3D без WebGL2 недоступен даже по выбору. */
export function resolveMode(
  preferred: TimelineMode | null,
  env: { reduced: boolean; webgl: boolean },
): TimelineMode {
  if (!env.webgl) return '2d';
  return preferred ?? (env.reduced ? '2d' : '3d');
}

export function useTimelineState(events: readonly WarEvent[]) {
  const [params, setParams] = useSearchParams();
  const { year, eventId } = readTimelineParams(params, events);
  const yearEvents = useMemo(() => eventsOfYear(events, year), [events, year]);

  const write = (nextYear: Year, nextEvent: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('year', String(nextYear));
        if (nextEvent) next.set('event', nextEvent);
        else next.delete('event');
        return next;
      },
      { replace: true },
    );

  return {
    year,
    eventId,
    yearEvents,
    selected: yearEvents.find((e) => e.id === eventId) ?? null,
    isFirst: year === FIRST,
    isLast: year === LAST,
    /** Смена года снимает выбор события: оно принадлежит другому году. */
    setYear: (y: Year) => write(y, y === year ? eventId : null),
    step: (dir: -1 | 1) => {
      const y = stepYear(year, dir);
      write(y, y === year ? eventId : null);
    },
    /** Выбор события переключает шкалу на его год; null снимает выбор. */
    select(id: string | null) {
      const event = id ? events.find((e) => e.id === id) : undefined;
      const y = event ? yearOf(event.date) : null;
      write(y ?? year, y ? (event?.id ?? null) : null);
    },
  };
}
