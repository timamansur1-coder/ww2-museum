import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const tab = (page: Page, year: number) => page.getByRole('tab', { name: String(year) });
const yearItems = (page: Page) => page.getByRole('tabpanel').getByRole('listitem');
const canvas = (page: Page) =>
  page.getByRole('img', { name: /Пространственная хронология/ }).locator('canvas');

async function seriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

test.describe('/timeline — хронология', () => {
  test('3D по умолчанию: сцена отрисована, события 1939 года, шкала 1939–1945', async ({
    page,
  }) => {
    await page.goto('/timeline');
    await expect(page.locator('[data-mode]')).toHaveAttribute('data-mode', '3d');
    await expect(canvas(page)).toBeVisible();
    await expect(page.getByRole('tab')).toHaveText([
      '1939',
      '1940',
      '1941',
      '1942',
      '1943',
      '1944',
      '1945',
    ]);
    await expect(tab(page, 1939)).toHaveAttribute('aria-selected', 'true');
    await expect(yearItems(page)).toHaveText([/Нападение Германии на Польшу/]);
    await expect(page.getByRole('button', { name: 'Предыдущий год' })).toBeDisabled();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('годы: клик, стрелки, Home/End и кнопки сцены синхронизированы с URL', async ({ page }) => {
    await page.goto('/timeline');
    await tab(page, 1943).click();
    await expect(page).toHaveURL(/\?year=1943$/);
    await expect(tab(page, 1943)).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: 'События 1943 года' })).toBeVisible();

    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/year=1944/);
    await expect(tab(page, 1944)).toBeFocused();
    await page.keyboard.press('End');
    await expect(page).toHaveURL(/year=1945/);
    await expect(page.getByRole('button', { name: 'Следующий год' })).toBeDisabled();
    await page.keyboard.press('Home');
    await expect(page).toHaveURL(/year=1939/);

    await page.getByRole('button', { name: 'Следующий год' }).click();
    await expect(page).toHaveURL(/year=1940/);
    await expect(tab(page, 1940)).toHaveAttribute('aria-selected', 'true');
  });

  test('узлы событий по годам 1939–1945 и выбор события пишет ?event=', async ({ page }) => {
    await page.goto('/timeline');
    const perYear = { 1939: 1, 1940: 1, 1941: 3, 1942: 4, 1943: 1, 1944: 1, 1945: 5 };
    for (const [year, count] of Object.entries(perYear)) {
      await tab(page, Number(year)).click();
      await expect(yearItems(page), year).toHaveCount(count);
    }
    await tab(page, 1943).click();
    await yearItems(page)
      .getByRole('button', { name: /Курская битва/ })
      .click();
    await expect(page).toHaveURL(
      /year=1943.*event=battle-of-kursk|event=battle-of-kursk.*year=1943/,
    );
    await expect(page.getByRole('article', { name: 'Курская битва' })).toContainText(
      'Курского выступа',
    );
  });

  test('ссылка ?year= открывает нужный год; мусор даёт 1939', async ({ page }) => {
    await page.goto('/timeline?year=1942');
    await expect(tab(page, 1942)).toHaveAttribute('aria-selected', 'true');
    await page.goto('/timeline?year=1990&event=nope');
    await expect(tab(page, 1939)).toHaveAttribute('aria-selected', 'true');
  });

  test('reduced motion: автоматически 2D, 3D можно включить вручную', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/timeline');
    await expect(page.locator('[data-mode]')).toHaveAttribute('data-mode', '2d');
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(page.getByText('уменьшение движения', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: '2D-лента' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await seriousViolations(page)).toEqual([]);

    await page.getByRole('button', { name: '3D-пространство' }).click();
    await expect(canvas(page)).toBeVisible();
  });

  test('переключение 3D ↔ 2D несколько раз: сцена монтируется и снимается без ошибок', async ({
    page,
  }) => {
    await page.goto('/timeline');
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: '2D-лента' }).click();
      await expect(page.locator('canvas')).toHaveCount(0);
      await page.getByRole('button', { name: '3D-пространство' }).click();
      await expect(canvas(page)).toBeVisible();
    }
  });

  test('колесо: обычное прокручивает страницу, Shift+колесо листает годы', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'колесо мыши — сценарий десктопа');
    await page.goto('/timeline');
    const stage = canvas(page);
    await expect(stage).toBeVisible();
    await stage.hover();

    await page.keyboard.down('Shift');
    await page.mouse.wheel(0, 120);
    await page.keyboard.up('Shift');
    await expect(page).toHaveURL(/year=1940/);
    // Chromium «защёлкивает» жест колеса ~100 мс: без паузы обычное колесо считалось бы продолжением Shift-жеста
    await page.waitForTimeout(300);

    const before = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
    await expect(page).toHaveURL(/year=1940/);
  });
});
