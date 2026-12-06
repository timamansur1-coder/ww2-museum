import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

// Глава «Решающие сражения» зала /war: пять развёрнутых кампаний (F4-03).
const CAMPAIGNS = [
  { id: 'moscow', title: 'Битва за Москву', event: 'battle-of-moscow' },
  { id: 'midway', title: 'Битва за Мидуэй', event: 'battle-of-midway' },
  { id: 'stalingrad', title: 'Сталинградская битва', event: 'battle-of-stalingrad' },
  { id: 'kursk', title: 'Курская битва', event: 'battle-of-kursk' },
  {
    id: 'normandy',
    title: 'Высадка в Нормандии и операция «Оверлорд»',
    event: 'normandy-landings',
  },
] as const;

test('пять кампаний: якорь, три части очерка, FactBox и источники со ссылкой на блок источников', async ({
  page,
}) => {
  await page.goto('/war');
  for (const c of CAMPAIGNS) {
    const item = page.locator(`#campaign-${c.id}`);
    await expect(item).toHaveCount(1);
    await expect(item.getByRole('heading', { level: 3 })).toHaveText(c.title);
    await expect(item.getByRole('heading', { level: 4 })).toHaveText([
      'Предпосылки и силы сторон',
      'Ход сражения',
      'Стратегическое значение',
    ]);
    const fact = item.getByRole('complementary', { name: /^Ключевые факты: / });
    await expect(fact).toHaveCount(1);
    await expect(fact.getByRole('link').first()).toHaveAttribute('href', /^\/war#source-/);
    const hrefs = await item
      .locator('cite')
      .evaluateAll((els) => els.map((el) => el.closest('a')?.getAttribute('href')));
    expect(hrefs.length, c.id).toBeGreaterThanOrEqual(2);
    for (const href of hrefs) expect(href, c.id).toMatch(/^\/war#source-[a-z0-9-]+$/);
    await expect(item.getByRole('link', { name: 'Показать на карте' })).toHaveAttribute(
      'href',
      `/map?event=${c.event}`,
    );
  }
});

test('якорь /war#campaign-kursk прокручивает к кампании', async ({ page }) => {
  await page.goto('/war#campaign-kursk');
  const kursk = page.locator('#campaign-kursk');
  await expect(kursk).toContainText('Курская битва');
  await expect(kursk).toBeInViewport();
});

test('источник кампании раскрывает блок источников зала и подсвечивает запись', async ({
  page,
}) => {
  await page.goto('/war#campaign-stalingrad');
  await page
    .locator('#campaign-stalingrad')
    .getByRole('link', { name: /Сталинградская битва/ })
    .first()
    .click();
  await expect(page).toHaveURL('/war#source-bse-stalingrad-battle');
  await expect(page.locator('details#sources')).toHaveAttribute('open', '');
  const item = page.locator('#source-bse-stalingrad-battle');
  await expect(item).toBeInViewport();
  await expect(item).toHaveAttribute('data-highlight', 'true');
});

test('«Показать на карте» открывает событие на карте', async ({ page }) => {
  await page.goto('/war#campaign-midway');
  await page.locator('#campaign-midway').getByRole('link', { name: 'Показать на карте' }).click();
  await expect(page).toHaveURL('/map?event=battle-of-midway');
  await expect(page.locator('#map-event-title')).toHaveText('Битва за Мидуэй');
});

test('со слайда сцены на главной — к кампании в зале «Война»', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('link', { name: 'Курская битва: подробнее в зале «Война»' }).click();
  await expect(page).toHaveURL('/war#campaign-kursk');
  await expect(page.locator('#campaign-kursk')).toBeInViewport();
});

test('axe: глава «Решающие сражения» — 0 нарушений critical/serious', async ({ page }) => {
  await page.goto('/war#campaign-normandy');
  await expect(page.locator('#campaign-normandy')).toBeInViewport();
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const serious = violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(serious).toEqual([]);
});
