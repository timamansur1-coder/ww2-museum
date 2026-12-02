import { describe, expect, it } from 'vitest';
import { formatDateRange } from './formatDate';

describe('formatDateRange', () => {
  it('одна дата и неполные даты', () => {
    expect(formatDateRange('1944-06-06')).toBe('6 июня 1944');
    expect(formatDateRange('1943-07')).toBe('июль 1943');
    expect(formatDateRange('1945')).toBe('1945');
  });

  it('диапазоны: месяц, год, разные годы', () => {
    expect(formatDateRange('1942-06-03', '1942-06-07')).toBe('3–7 июня 1942');
    expect(formatDateRange('1943-07-05', '1943-08-23')).toBe('5 июля — 23 августа 1943');
    expect(formatDateRange('1941-09-30', '1942-04-20')).toBe('30 сентября 1941 — 20 апреля 1942');
  });
});
