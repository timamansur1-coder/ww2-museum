import type { ContentRegistry, DatePrecision } from '../types/history';

const DATE_FORMAT: Record<DatePrecision, RegExp> = {
  day: /^\d{4}-\d{2}-\d{2}$/,
  month: /^\d{4}-\d{2}$/,
  year: /^\d{4}$/,
};

/** Проверяет, что строка — реальная календарная дата в заданной точности. */
export function isValidDate(value: string, precision: DatePrecision = 'day'): boolean {
  if (!DATE_FORMAT[precision].test(value)) return false;
  const padded =
    precision === 'year' ? `${value}-01-01` : precision === 'month' ? `${value}-01` : value;
  const d = new Date(`${padded}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(padded);
}

/** Возвращает список нарушений целостности. Пустой список — данные корректны. */
export function validateContent(c: ContentRegistry): string[] {
  const errors: string[] = [];
  const sourceIds = new Set(c.sources.map((s) => s.id));
  const mediaIds = new Set(c.media.map((m) => m.id));

  const groups = {
    sources: c.sources,
    facts: c.facts,
    events: c.events,
    people: c.people,
    media: c.media,
  };
  for (const [kind, items] of Object.entries(groups)) {
    const seen = new Set<string>();
    for (const { id } of items) {
      if (!id.trim()) errors.push(`${kind}: пустой id`);
      if (seen.has(id)) errors.push(`${kind}: повторяющийся id "${id}"`);
      seen.add(id);
    }
  }

  for (const s of c.sources) {
    if (!isValidDate(s.accessedAt)) errors.push(`source "${s.id}": неверная дата accessedAt`);
  }

  const cited = [
    ...c.facts.map((x) => ({ label: `fact "${x.id}"`, sources: x.sources })),
    ...c.events.map((x) => ({ label: `event "${x.id}"`, sources: x.sources })),
    ...c.people.map((x) => ({ label: `person "${x.id}"`, sources: x.sources })),
  ];
  for (const { label, sources } of cited) {
    if (sources.length === 0) errors.push(`${label}: нет источника`);
    for (const id of sources) {
      if (!sourceIds.has(id)) errors.push(`${label}: неизвестный источник "${id}"`);
    }
  }

  for (const e of c.events) {
    if (!isValidDate(e.date, e.datePrecision)) errors.push(`event "${e.id}": неверная дата`);
    if (e.endDate !== undefined) {
      if (!isValidDate(e.endDate, e.datePrecision))
        errors.push(`event "${e.id}": неверная endDate`);
      else if (e.endDate < e.date) errors.push(`event "${e.id}": endDate раньше date`);
    }
  }

  for (const x of [...c.events, ...c.people]) {
    for (const id of x.mediaIds) {
      if (!mediaIds.has(id)) errors.push(`"${x.id}": неизвестное медиа "${id}"`);
    }
  }

  for (const m of c.media) {
    if (!m.license.trim()) errors.push(`media "${m.id}": нет лицензии`);
    if (!m.alt.trim()) errors.push(`media "${m.id}": нет alt-текста`);
    if (!sourceIds.has(m.sourceId))
      errors.push(`media "${m.id}": неизвестный источник "${m.sourceId}"`);
  }

  return errors;
}
