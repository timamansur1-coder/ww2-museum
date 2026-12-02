import { expect, test } from './fixtures';

test.describe('/map — интерактивная карта', () => {
  test('опубликованные события в списке; фильтры театра и периода сужают его', async ({ page }) => {
    await page.goto('/map');
    await expect(page.getByLabel('Период')).toHaveValue('');
    await expect(page.getByLabel('Театр военных действий')).toHaveValue('');
    const items = page.getByRole('region', { name: 'События' }).getByRole('listitem');
    await expect(items).toHaveCount(16);
    await expect(page.getByText('Подложка: Natural Earth', { exact: false })).toBeVisible();

    await page.getByLabel('Театр военных действий').selectOption('pacific');
    await expect(items).toHaveCount(5);
    await page.getByLabel('Период').selectOption('1941-1942');
    await expect(items).toHaveCount(2);
    await expect(items).toContainText(['Нападение на Перл-Харбор', 'Битва за Мидуэй']);
    await page.getByLabel('Театр военных действий').selectOption('');
    await page.getByLabel('Период').selectOption('1944-1945');
    await expect(items).toHaveCount(6);
  });

  test('клик по событию в списке пишет ?event= и открывает справку с источником', async ({
    page,
  }) => {
    await page.goto('/map');
    const midway = page.getByRole('button', { name: /Битва за Мидуэй/ });
    await midway.click();
    await expect(page).toHaveURL(/event=battle-of-midway/);
    await expect(midway).toHaveAttribute('aria-pressed', 'true');
    const detail = page.getByRole('article', { name: 'Битва за Мидуэй' });
    await expect(detail).toContainText('Атолл Мидуэй');
    await expect(detail.getByRole('link')).toHaveAttribute(
      'href',
      '/map?event=battle-of-midway#source-nww2m-midway',
    );
    await page.goto('/map?event=surrender-of-japan');
    await expect(page.getByRole('article', { name: 'Капитуляция Японии' })).toBeVisible();
  });

  test('маркер на карте: клик по точке события пишет ?event=', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // jumpTo без перелёта
    await page.goto('/map');
    const canvas = page.locator('.maplibregl-canvas');
    const item = page.getByRole('button', { name: /Сталинградская битва/ });
    // Выбор в списке центрирует карту на событии (после её загрузки); снимаем выбор и кликаем
    // в центр холста — в маркер. Сталинград взят из середины карты: у края (Мидуэй, −177°)
    // центр ограничен, т. к. renderWorldCopies: false.
    await expect(async () => {
      await item.click();
      await item.click();
      await expect(page).not.toHaveURL(/event=/);
      const box = await canvas.boundingBox();
      if (!box) throw new Error('нет холста карты');
      await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
      await expect(page).toHaveURL(/event=battle-of-stalingrad/, { timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(item).toHaveAttribute('aria-pressed', 'true');
  });

  test('карта MapLibre отрисована из локальной подложки, без внешних запросов', async ({
    page,
  }) => {
    const external: string[] = [];
    page.on('request', (r) => {
      if (!r.url().startsWith('http://localhost') && !/^(data|blob):/.test(r.url()))
        external.push(r.url());
    });
    const land = page.waitForResponse((r) => r.url().endsWith('/map/ne_110m_land.geojson'));
    await page.goto('/map');
    const canvas = page.locator('.maplibregl-canvas');
    await expect(canvas).toBeVisible();
    expect((await land).status()).toBe(200);
    await expect(canvas).toHaveAttribute('aria-label', /Карта событий/);
    await expect(page.getByRole('button', { name: 'Приблизить' })).toBeVisible();
    await expect(page.getByText('Карта не загрузилась')).toHaveCount(0);
    expect(external).toEqual([]);
  });

  test('фильтры читаются из URL и пишутся в URL; мусорные значения игнорируются', async ({
    page,
  }) => {
    await page.goto('/map?period=1943&theater=pacific');
    await expect(page.getByLabel('Период')).toHaveValue('1943');
    await expect(page.getByLabel('Театр военных действий')).toHaveValue('pacific');

    await page.getByLabel('Период').selectOption('1944-1945');
    await expect(page).toHaveURL(/period=1944-1945/);
    await page.getByLabel('Театр военных действий').selectOption('');
    await expect(page).not.toHaveURL(/theater=/);

    await page.goto('/map?period=1950&theater=mars&event=nope');
    await expect(page.getByLabel('Период')).toHaveValue('');
    await expect(page.getByLabel('Театр военных действий')).toHaveValue('');
  });

  test('reduced motion: карта открывается без ошибок', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/map');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Интерактивная карта');
  });
});
