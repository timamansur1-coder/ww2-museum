import { test as base, expect } from '@playwright/test';

/** Любой console.error или необработанное исключение на странице валит тест (план, 13.2). */
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
      });
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      await provide(errors);
      expect(errors, 'ошибки в консоли страницы').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const ROUTES = [
  { path: '/', theme: 'home', h1: 'Вторая мировая война 1939–1945' },
  { path: '/war', theme: 'war', h1: 'Война 1939–1945: основное' },
  { path: '/nuclear', theme: 'nuclear', h1: 'Ядерный проект' },
  { path: '/holocaust', theme: 'holocaust', h1: 'Холокост и гражданское население' },
  { path: '/kyrgyzstan', theme: 'kyrgyzstan', h1: 'Кыргызстан в годы войны' },
  { path: '/map', theme: 'map', h1: 'Интерактивная карта' },
  { path: '/timeline', theme: 'timeline', h1: 'Хронология' },
  { path: '/figures', theme: 'figures', h1: 'Личности' },
  { path: '/no-such-hall', theme: 'home', h1: 'Такого зала нет' },
] as const;

// Опубликованные личности зала «Кыргызстан» (F5-01; Таранчиев — с F5-02, по Указу УП-1906)
export const KYRGYZ_PUBLISHED = [
  'Чолпонбай Тулебердиев',
  'Дайыр Асанов',
  'Иван Васильевич Панфилов',
  'Дуйшенкул Шопоков',
  'Евдокия Борисовна Пасько',
  'Исмаилбек Таранчиев',
  'Калыйнур Усенбеков',
  'Токтогон Алтыбасарова',
] as const;
