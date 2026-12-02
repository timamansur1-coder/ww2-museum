import { expect, ROUTES, test } from './fixtures';

const NOT_FOUND = 'Такого зала нет';

test.describe('/archive — архив и источники', () => {
  test('методология и реестр с карточками-якорями source-<id>', async ({ page }) => {
    await page.goto('/archive');
    for (const title of ['Как проверяются факты', 'Статус проверки', 'Изображения и лицензии']) {
      await expect(page.getByRole('heading', { level: 3, name: title })).toBeVisible();
    }
    await expect(page.getByRole('status')).toHaveText(/^Найдено: \d+$/);
    const cards = page.locator('li[id^="source-"]');
    expect(await cards.count()).toBeGreaterThanOrEqual(20);
    await expect(page.getByRole('status')).toHaveText(`Найдено: ${await cards.count()}`);
    await expect(page.locator('#source-nara-surrender-of-japan')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('поиск по шифру и фильтр по типу сужают реестр; пустой результат — сообщение', async ({
    page,
  }) => {
    await page.goto('/archive');
    await page.getByRole('searchbox', { name: /Поиск по названию/ }).fill('Record Group 218');
    await expect(page.getByRole('status')).toHaveText('Найдено: 1');
    await expect(page.locator('#source-nara-surrender-of-japan')).toBeVisible();
    await page.getByLabel('Тип источника').selectOption('memoir');
    await expect(page.getByRole('status')).toHaveText('Найдено: 0');
    await expect(page.getByText('По запросу ничего не найдено', { exact: false })).toBeVisible();
  });

  test('DocumentViewer: открытие, метаданные, Escape, возврат фокуса и блокировка прокрутки', async ({
    page,
  }) => {
    await page.goto('/archive');
    const open = page.getByRole('button', { name: /Открыть карточку: Surrender of Japan/ });
    await open.click();
    const dialog = page.getByRole('dialog', { name: /Surrender of Japan/ });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toContainText('Record Group 218');
    await expect(page).toHaveURL(/source=nara-surrender-of-japan/);
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden');
    await expect(dialog.getByRole('button', { name: 'Закрыть' })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Закрыть' })).toBeFocused(); // фокус по кругу
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
    await expect(page).not.toHaveURL(/source=/);
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
  });

  test('печатный справочник без ссылки: карточка с выходными данными, без внешней ссылки', async ({
    page,
  }) => {
    await page.goto('/archive?source=hsu-dictionary-v1');
    const dialog = page.getByRole('dialog', { name: /Герои Советского Союза/ });
    await expect(dialog).toContainText('Воениздат, 1987');
    await expect(dialog.locator('a[href^="http"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('ссылка ?source=<id> сразу открывает карточку; клик по фону закрывает', async ({ page }) => {
    await page.goto('/archive?source=bse-stalingrad-battle');
    const dialog = page.getByRole('dialog', { name: /Сталинградская битва/ });
    await expect(dialog).toContainText('Большая советская энциклопедия');
    await page.mouse.click(5, 400);
    await expect(dialog).toHaveCount(0);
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
