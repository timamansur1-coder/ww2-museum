import { expect, KYRGYZ_PUBLISHED, test } from './fixtures';

// Каркасы опорных залов (D2-03…D2-06) и витрина «Экспозиция музея» на главной (F5-04).
// h1, отсутствие горизонтальной прокрутки и axe для всех маршрутов — в routes.spec.ts.

const HALLS = [
  { path: '/war', chapters: 7, middle: 'course' },
  { path: '/nuclear', chapters: 8, middle: 'hiroshima' },
  { path: '/holocaust', chapters: 8, middle: 'camps' },
  { path: '/kyrgyzstan', chapters: 5, middle: 'evacuation' },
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

// F5-02: заглушки убраны — у каждой главы есть текст с источниками, у каждого зала — хронология
for (const hall of HALLS) {
  test(`${hall.path}: без заглушек; у глав текст и источники; хронология заполнена`, async ({
    page,
  }) => {
    await page.goto(hall.path);
    const main = page.locator('main');
    for (const stub of ['по мере проверки', 'ещё не опубликованы', 'пока не внесены', 'Глава о ']) {
      await expect(main.getByText(stub)).toHaveCount(0);
    }
    const timeline = page.getByRole('complementary', { name: /^Хронология/ });
    await expect(timeline.getByRole('listitem').first()).toBeVisible();
    for (const id of await main
      .locator('section[aria-labelledby]')
      .filter({ has: page.getByRole('heading', { level: 2 }) })
      .evaluateAll((els) => els.map((el) => el.id))) {
      const chapter = page.locator(`section#${id}`);
      await expect(chapter.locator('p').first(), id).not.toBeEmpty();
      await expect(chapter.locator('a[href*="#source-"]').first(), id).toBeAttached();
    }
  });
}

test('desktop: левая колонка выше экрана прокручивается колесом сама', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'на узком экране колонки нет');
  await page.goto('/war');
  const rail = page.locator('[data-lenis-prevent]');
  const tall = await rail.evaluate((el) => el.scrollHeight > el.clientHeight);
  expect(tall).toBe(true);
  await rail.hover();
  await page.mouse.wheel(0, 400);
  await expect.poll(() => rail.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});

test('desktop ≥ 1100px: три колонки — оглавление слева, маргиналии справа от текста', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'на узком экране — один поток');
  await page.goto('/nuclear');
  const nav = await page.getByRole('navigation', { name: 'Главы зала' }).boundingBox();
  const text = await page.locator('#trinity p').first().boundingBox();
  const margin = await page.locator('#trinity figure').first().boundingBox();
  expect(nav && text && margin).toBeTruthy();
  if (!nav || !text || !margin) return;
  expect(nav.x + nav.width).toBeLessThanOrEqual(text.x);
  expect(text.x + text.width).toBeLessThanOrEqual(margin.x);
});

test('/kyrgyzstan: все 8 личностей — Панфилов в «Мобилизации», Алтыбасарова в «Эвакуации», герои в «Героях»', async ({
  page,
}) => {
  await page.goto('/kyrgyzstan');
  const placed: Record<string, string> = {
    'Иван Васильевич Панфилов': '#mobilization',
    'Токтогон Алтыбасарова': '#evacuation',
  };
  for (const name of KYRGYZ_PUBLISHED) {
    await expect(
      page.locator(placed[name] ?? '#heroes').getByRole('article', { name }),
      name,
    ).toHaveCount(1);
  }
});

test('/holocaust: без scroll-сцен, пинов и анимированного зерна', async ({ page }) => {
  await page.goto('/holocaust');
  await expect(page.locator('[data-scene]')).toHaveCount(0);
  await expect(page.locator('.pin-spacer')).toHaveCount(0);
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('главная: «Экспозиция музея» — шесть разделов I–VI со снимками и переходом в раздел', async ({
  page,
}) => {
  await page.goto('/');
  const exhibition = page.getByRole('region', { name: 'Экспозиция музея' });
  const links = exhibition.getByRole('heading', { level: 3 }).getByRole('link');
  await expect(links).toHaveCount(6);
  expect(await links.evaluateAll((els) => els.map((el) => el.getAttribute('href')))).toEqual([
    '/map',
    '/war',
    '/figures',
    '/kyrgyzstan',
    '/holocaust',
    '/nuclear',
  ]);
  await expect(links.first()).toHaveAccessibleName(/^Раздел I: /);
  await expect(links.last()).toHaveAccessibleName(/^Раздел VI: /);
  await expect(exhibition.locator('img[loading="lazy"]')).toHaveCount(6);

  await links.filter({ hasText: 'Кыргызстан в годы войны' }).click();
  await expect(page).toHaveURL('/kyrgyzstan');
});

test('главная: «Обзор экспозиции» прокручивает к витрине и переносит на неё фокус', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Начать осмотр' })
    .getByRole('button', { name: 'Обзор экспозиции' })
    .click();
  const exhibition = page.getByRole('region', { name: 'Экспозиция музея' });
  await expect(exhibition).toBeFocused();
  await expect(exhibition.getByRole('heading', { level: 2 })).toBeInViewport();
});

test('главная: финал ведёт в «Карту и хронологию»', async ({ page }) => {
  await page.goto('/');
  const finale = page.getByRole('region', { name: 'Шесть лет войны на одной карте' });
  await expect(finale.getByRole('link', { name: 'Открыть карту и хронологию' })).toHaveAttribute(
    'href',
    '/map',
  );
});
