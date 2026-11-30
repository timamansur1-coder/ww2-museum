import { expect, test } from './fixtures';

test.describe('/map — интерактивная карта', () => {
  test('пустое состояние, фильтры и подпись подложки', async ({ page }) => {
    await page.goto('/map');
    await expect(page.getByLabel('Период')).toHaveValue('');
    await expect(page.getByLabel('Театр военных действий')).toHaveValue('');
    await expect(page.getByText('События ещё не опубликованы', { exact: false })).toBeVisible();
    await expect(page.getByText('Подложка: Natural Earth', { exact: false })).toBeVisible();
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
