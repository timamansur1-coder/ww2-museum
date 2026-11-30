import { expect, ROUTES, test } from './fixtures';

const NOT_FOUND = 'Такого зала нет';

test.describe('/archive — архив и источники', () => {
  test('методология, пустой реестр и счётчик', async ({ page }) => {
    await page.goto('/archive');
    for (const title of ['Как проверяются факты', 'Статус проверки', 'Изображения и лицензии']) {
      await expect(page.getByRole('heading', { level: 3, name: title })).toBeVisible();
    }
    await expect(page.getByRole('status')).toHaveText('Записей в реестре: 0');
    await expect(
      page.getByText('Реестр источников находится на этапе верификации', { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('поиск и фильтр пишутся в URL и восстанавливаются по ссылке; мусор игнорируется', async ({
    page,
  }) => {
    await page.goto('/archive');
    const search = page.getByRole('searchbox', { name: /Поиск по названию/ });
    const type = page.getByLabel('Тип источника');

    await search.fill('шифр');
    await expect(page).toHaveURL(/q=%D1%88%D0%B8%D1%84%D1%80/);
    await type.selectOption('memoir');
    await expect(page).toHaveURL(/type=memoir/);
    await search.fill('');
    await expect(page).not.toHaveURL(/q=/);
    await type.selectOption('');
    await expect(page).toHaveURL(/\/archive$/);

    await page.goto('/archive?type=official&q=abc');
    await expect(type).toHaveValue('official');
    await expect(search).toHaveValue('abc');

    await page.goto('/archive?type=poetry&source=nope');
    await expect(type).toHaveValue('');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('старый адрес /sources перенаправляет на /archive с query и якорем', async ({ page }) => {
    await page.goto('/sources?type=memoir#source-x');
    await expect(page).toHaveURL(/\/archive\?type=memoir#source-x$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Архив и источники');
  });
});

test('сквозная навигация: все внутренние ссылки всех залов ведут на существующие страницы', async ({
  page,
}) => {
  const hrefs = new Set<string>();
  for (const route of ROUTES.filter((r) => r.h1 !== NOT_FOUND)) {
    await page.goto(route.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(route.h1);
    const found = await page
      .locator('a[href^="/"]')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
    for (const h of found) hrefs.add(h.split('#')[0] ?? h);
  }
  expect(hrefs.size).toBeGreaterThanOrEqual(8);
  for (const href of hrefs) {
    await page.goto(href);
    await expect(page.getByRole('heading', { level: 1 }), href).not.toHaveText(NOT_FOUND);
  }
});
