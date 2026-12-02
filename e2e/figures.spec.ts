import { expect, test } from './fixtures';

// E2E идёт против production-сборки: биографии с verified: false не публикуются
// (CONTENT_GUIDE, раздел 3). После сверки владельцем здесь появятся карточки HeroCard.
test.describe('/figures — личности', () => {
  test('фильтр разделов пишется в URL; до сверки — пустое состояние', async ({ page }) => {
    await page.goto('/figures');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Личности');
    await expect(page.getByRole('button', { name: 'Все' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Военачальники' }).click();
    await expect(page).toHaveURL(/\?category=commander$/);
    await expect(page.getByRole('button', { name: 'Военачальники' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('status')).toHaveText(/^Биографий: \d+$/);
    await page.goto('/figures?category=nope');
    await expect(page.getByRole('button', { name: 'Все' })).toHaveAttribute('aria-pressed', 'true');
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

test('зал «Война»: якорь /war#campaign-<id> ведёт к кампании в главе «Решающие сражения»', async ({
  page,
}) => {
  await page.goto('/war#campaign-kursk');
  const kursk = page.locator('#campaign-kursk');
  await expect(kursk).toContainText('Курская битва');
  await expect(kursk).toBeInViewport();
  for (const id of ['moscow', 'midway', 'stalingrad', 'kursk', 'normandy']) {
    await expect(page.locator(`#campaign-${id}`)).toHaveCount(1);
  }
});
