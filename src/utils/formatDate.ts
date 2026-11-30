const MONTHS_NOM = [
  'январь',
  'февраль',
  'март',
  'апрель',
  'май',
  'июнь',
  'июль',
  'август',
  'сентябрь',
  'октябрь',
  'ноябрь',
  'декабрь',
];

const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

/** ISO YYYY-MM-DD → части даты; неполные даты (YYYY, YYYY-MM) дают undefined у отсутствующих частей. */
function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

/**
 * Дата или диапазон по-русски, как требует CONTENT_GUIDE (раздел 5): «6 июня 1944»,
 * «3–7 июня 1942», «5 июля — 23 августа 1943», «30 сентября 1941 — 20 апреля 1942».
 */
export function formatDateRange(date: string, endDate?: string): string {
  const a = parts(date);
  const full = (p: ReturnType<typeof parts>) =>
    [p.d, p.m ? (p.d ? MONTHS : MONTHS_NOM)[p.m - 1] : undefined, p.y]
      .filter((x) => x !== undefined)
      .join(' ');
  if (!endDate) return full(a);
  const b = parts(endDate);
  if (a.y === b.y && a.m === b.m && a.d && b.d) return `${a.d}–${full(b)}`;
  if (a.y === b.y && a.d && a.m) return `${a.d} ${MONTHS[a.m - 1]} — ${full(b)}`;
  return `${full(a)} — ${full(b)}`;
}
