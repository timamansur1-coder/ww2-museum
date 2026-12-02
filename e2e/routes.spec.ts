import AxeBuilder from '@axe-core/playwright';
import { expect, ROUTES, test } from './fixtures';

for (const route of ROUTES) {
  test.describe(`маршрут ${route.path}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(route.path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(route.h1);
    });

    test('один h1, тема зала, landmarks', async ({ page }) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.locator('main')).toHaveAttribute('data-theme', route.theme);
      await expect(page.getByRole('banner')).toBeVisible();
      await expect(page.getByRole('contentinfo')).toBeAttached();
    });

    test('нет горизонтальной прокрутки', async ({ page }) => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });

    test('каждая ссылка «Источник» ведёт к записи в блоке источников этой страницы', async ({
      page,
    }) => {
      const missing = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLAnchorElement>('a[href*="#source-"]')]
          .map((a) => decodeURIComponent(a.hash.slice(1)))
          .filter((id) => !document.querySelector(`details#sources [id="${id}"]`)),
      );
      expect(missing).toEqual([]);
    });

    test('axe: 0 нарушений critical/serious (WCAG 2.2 AA)', async ({ page }) => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const serious = violations
        .filter((v) => v.impact === 'critical' || v.impact === 'serious')
        .map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect(serious).toEqual([]);
    });
  });
}

test('шрифты Oswald, PT Serif и IBM Plex Mono загружаются локально', async ({ page }) => {
  await page.goto('/');
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  for (const family of ['Oswald', 'PT Serif', 'IBM Plex Mono']) {
    expect(loaded.map((f) => f.replaceAll('"', ''))).toContain(family);
  }
});

test('клиентский переход из Hero в зал без перезагрузки', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => ((window as unknown as { marker: number }).marker = 1));
  await page.getByRole('navigation', { name: 'Входы в залы' }).getByRole('link').first().click();
  await expect(page).toHaveURL('/war');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Война 1939–1945: основное');
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1);
});
