import { expect, KYRGYZ_PUBLISHED, test } from './fixtures';

// Каркасы опорных залов (D2-03…D2-06) и блок «Залы музея» на главной (D2-09).
// h1, отсутствие горизонтальной прокрутки и axe для всех маршрутов — в routes.spec.ts.

const HALLS = [
  { path: '/war', chapters: 7, middle: 'course' },
  { path: '/nuclear', chapters: 9, middle: 'hiroshima' },
  { path: '/holocaust', chapters: 10, middle: 'camps' },
  { path: '/kyrgyzstan', chapters: 8, middle: 'evacuation' },
] as const;

for (const hall of HALLS) {
  test.describe(`зал ${hall.path}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(hall.path);
      await page.getByRole('heading', { level: 1 }).waitFor();
    });

    test(`${hall.chapters} глав с номерами и оглавление с теми же якорями`, async ({ page }) => {
      const main = page.getByRole('main');
      const chapters = main.locator('section[aria-labelledby]').filter({
        has: page.getByRole('heading', { level: 2, name: /^[IVX]+\. / }),
      });
      await expect(chapters).toHaveCount(hall.chapters);
      await expect(chapters.first().getByRole('heading', { level: 2 })).toHaveText(/^I\. /);

      const nav = page.getByRole('navigation', { name: 'Главы зала' });
      const links = nav.getByRole('link');
      await expect(links).toHaveCount(hall.chapters);
      const ids = await chapters.evaluateAll((els) => els.map((el) => `#${el.id}`));
      expect(await links.evaluateAll((els) => els.map((el) => el.getAttribute('href')))).toEqual(
        ids,
      );
    });

    test('ChapterNav: aria-current="location" следует за кликом и прокруткой', async ({ page }) => {
      const nav = page.getByRole('navigation', { name: 'Главы зала' });
      const current = nav.locator('[aria-current="location"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveAttribute(
        'href',
        '#' + (await nav.getByRole('link').first().getAttribute('href'))?.slice(1),
      );

      // Клик по пункту (на мобильных это видимая часть строки оглавления)
      const third = nav.getByRole('link').nth(2);
      await third.click();
      await expect(third).toHaveAttribute('aria-current', 'location');

      // Прокрутка: активной становится глава в середине экрана
      await page.evaluate((id) => {
        document.getElementById(id)?.scrollIntoView({ block: 'center' });
      }, hall.middle);
      await expect(nav.locator(`a[href="#${hall.middle}"]`)).toHaveAttribute(
        'aria-current',
        'location',
      );
      await expect(current).toHaveCount(1);
    });
  });
}

test('/nuclear: мини-хронология показывает пустое состояние', async ({ page }) => {
  await page.goto('/nuclear');
  const aside = page.getByRole('complementary', { name: 'Хронология проекта' });
  await expect(aside).toContainText('События хронологии ещё не опубликованы');
  await expect(aside.getByRole('list')).toHaveCount(0);
});

test('/kyrgyzstan: герои — в главе «Герои», Алтыбасарова — в «Эвакуации», Таранчиев скрыт', async ({
  page,
}) => {
  await page.goto('/kyrgyzstan');
  for (const name of KYRGYZ_PUBLISHED.filter((n) => n !== 'Токтогон Алтыбасарова')) {
    await expect(page.locator('#heroes').getByRole('article', { name })).toHaveCount(1);
  }
  await expect(
    page.locator('#evacuation').getByRole('article', { name: 'Токтогон Алтыбасарова' }),
  ).toHaveCount(1);
  await expect(page.getByRole('article', { name: 'Исмаилбек Таранчиев' })).toHaveCount(0);
});

test('/kyrgyzstan: стена памяти без имён показывает пояснение и не выдумывает источник', async ({
  page,
}) => {
  await page.goto('/kyrgyzstan');
  const memorial = page.getByRole('region', { name: 'Стена памяти' });
  await expect(memorial).toContainText('Имена пока не внесены');
  await expect(memorial.getByRole('list')).toHaveCount(0);
  await expect(memorial.locator('cite')).toHaveCount(0);
});

test('/holocaust: без scroll-сцен, пинов и анимированного зерна', async ({ page }) => {
  await page.goto('/holocaust');
  await expect(page.locator('[data-scene]')).toHaveCount(0);
  await expect(page.locator('.pin-spacer')).toHaveCount(0);
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('главная: «Залы музея» — четыре кадра I–IV и входы в карту и хронологию', async ({ page }) => {
  await page.goto('/');
  const halls = page.getByRole('region', { name: 'Залы музея' });
  const frames = halls.getByRole('heading', { level: 3 }).getByRole('link');
  await expect(frames).toHaveCount(4);
  expect(await frames.evaluateAll((els) => els.map((el) => el.getAttribute('href')))).toEqual([
    '/war',
    '/nuclear',
    '/holocaust',
    '/kyrgyzstan',
  ]);
  await expect(frames.first()).toHaveAccessibleName(/^Зал I: /);

  const tools = halls.getByRole('navigation', { name: 'Карта и хронология' }).getByRole('link');
  expect(await tools.evaluateAll((els) => els.map((el) => el.getAttribute('href')))).toEqual([
    '/map',
    '/timeline',
  ]);

  await halls.getByRole('link', { name: /Кыргызстан в годы войны/ }).click();
  await expect(page).toHaveURL('/kyrgyzstan');
});
