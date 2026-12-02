import { expect, test } from './fixtures';

// F5-03: хронология объединена с картой. Старые ссылки /timeline ведут в /map с тем же query.
test.describe('/timeline — перенаправление в «Карту и хронологию»', () => {
  test('/timeline → /map', async ({ page }) => {
    await page.goto('/timeline');
    await expect(page).toHaveURL('/map');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Карта и хронология');
  });

  test('query сохраняется: ?year= ставит шкалу на январь года, ?event= открывает событие', async ({
    page,
  }) => {
    await page.goto('/timeline?year=1944');
    await expect(page).toHaveURL('/map?year=1944');
    await expect(page.getByRole('slider', { name: 'Дата на шкале времени' })).toHaveAttribute(
      'aria-valuetext',
      'январь 1944',
    );
    await page.goto('/timeline?year=1943&event=battle-of-kursk');
    await expect(page).toHaveURL('/map?year=1943&event=battle-of-kursk');
    await expect(page.locator('#map-event-title')).toHaveText('Курская битва');
  });
});
