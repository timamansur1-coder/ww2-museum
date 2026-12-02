import AxeBuilder from '@axe-core/playwright';
import { expect, KYRGYZ_PUBLISHED, test } from './fixtures';

// E2E идёт против production-сборки: здесь видны только записи с verified: true
const TABS = [
  { id: 'leaders', label: 'Политические лидеры', count: 6 },
  { id: 'commanders', label: 'Военачальники', count: 7 },
  { id: 'heroes-and-science', label: 'Герои и учёные', count: 8 },
  { id: 'kyrgyzstan', label: 'Кыргызстан', count: 7 },
] as const;

test.describe('/figures — личности', () => {
  test('21 опубликованная справок FigureCard, у каждой источник; вкладки пишутся в URL', async ({
    page,
  }) => {
    await page.goto('/figures');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Личности');
    const all = page.getByRole('button', { name: 'Все личности' });
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    const cards = page.getByRole('article');
    await expect(cards).toHaveCount(21);
    await expect(page.getByRole('status')).toHaveText('Биографий: 21');
    for (const card of await cards.all()) {
      await expect(card.locator('a[href*="#source-"]').first()).toBeVisible();
    }

    for (const t of TABS) {
      await page.getByRole('button', { name: t.label }).click();
      await expect(page).toHaveURL(new RegExp(`\\?category=${t.id}$`));
      await expect(page.getByRole('button', { name: t.label })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(cards).toHaveCount(t.count);
    }
    await expect(page.getByRole('article', { name: 'Дайыр Асанов' })).toBeVisible();

    await all.click();
    await expect(page).toHaveURL(/\/figures$/);
    await page.goto('/figures?category=all');
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/figures?category=nope');
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(cards).toHaveCount(21);
  });

  test('вкладка «Кыргызстан»: все опубликованные личности поимённо, Таранчиев скрыт', async ({
    page,
  }) => {
    await page.goto('/figures?category=kyrgyzstan');
    for (const name of KYRGYZ_PUBLISHED) {
      await expect(page.getByRole('article', { name })).toBeVisible();
    }
    await expect(page.getByRole('article', { name: 'Исмаилбек Таранчиев' })).toHaveCount(0);
  });

  test('лидеры «Оси» — в нейтральной справке, не в мемориальной карточке', async ({ page }) => {
    await page.goto('/figures?category=leaders');
    const hitler = page.getByRole('article', { name: 'Адольф Гитлер' });
    await expect(hitler).toContainText('1889–1945 · Германия');
    await expect(hitler).toContainText('Политические лидеры');
    await expect(hitler.locator('a[href*="#source-"]')).toHaveCount(2);
    await expect(hitler.getByRole('img', { name: 'Портрет А. Гитлера' })).toBeVisible();
  });

  test('axe-core: 0 нарушений critical/serious на всех вкладках', async ({ page }) => {
    for (const q of ['', ...TABS.map((t) => `?category=${t.id}`)]) {
      await page.goto(`/figures${q}`);
      await expect(page.getByRole('article').first()).toBeVisible();
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const serious = violations
        .filter((v) => v.impact === 'critical' || v.impact === 'serious')
        .map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect(serious, q || 'all').toEqual([]);
    }
  });

  test('пункт «Личности» есть в меню и в подвале', async ({ page, isMobile }) => {
    await page.goto('/');
    if (isMobile) await page.getByRole('button', { name: /Залы/ }).click();
    await expect(
      page.getByRole('navigation', { name: 'Залы музея' }).getByRole('link', { name: /Личности/ }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('navigation', { name: 'Справочные разделы' })
        .getByRole('link', { name: 'Личности' }),
    ).toHaveAttribute('href', '/figures');
  });
});
