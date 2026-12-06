import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const list = (page: Page) => page.getByRole('region', { name: 'События' }).getByRole('listitem');
const slider = (page: Page) => page.getByRole('slider', { name: 'Дата на шкале времени' });
const stage = (page: Page) => page.locator('figure[data-slice]');
const card = (page: Page) => page.locator('article[aria-labelledby="map-event-title"]');

async function seriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

test.describe('/map — карта и хронология', () => {
  test('по умолчанию: сентябрь 1939, первый срез, карточка первого события, 19 событий', async ({
    page,
  }) => {
    await page.goto('/map');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Карта и хронология');
    await expect(list(page)).toHaveCount(19);
    await expect(slider(page)).toHaveValue('0');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'сентябрь 1939');
    await expect(stage(page)).toHaveAttribute('data-slice', 's1');
    await expect(page.locator('#map-event-title')).toHaveText('Нападение Германии на Польшу');
    await expect(page.getByText('Схема обобщённая', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: '← Предыдущее событие' })).toBeDisabled();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('выбор в списке пишет только ?event=, двигает шкалу и срез; источник — в панели', async ({
    page,
  }) => {
    await page.goto('/map');
    const midway = page.getByRole('button', { name: /Битва за Мидуэй/ });
    await midway.click();
    await expect(page).toHaveURL('/map?event=battle-of-midway');
    await expect(midway).toHaveAttribute('aria-pressed', 'true');
    await expect(card(page)).toContainText('Атолл Мидуэй');
    await expect(card(page).locator('a[href*="#source-"]')).toHaveAttribute(
      'href',
      '/map?event=battle-of-midway#source-nww2m-midway',
    );
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'июнь 1942');
    await expect(stage(page)).toHaveAttribute('data-slice', 's2');

    await card(page).locator('a[href*="#source-"]').click();
    await expect(page.locator('details#sources')).toHaveAttribute('open', '');
    const item = page.locator('#source-nww2m-midway');
    await expect(item).toBeInViewport();
    await expect(item).toHaveAttribute('data-highlight', 'true');
  });

  test('ползунок: стрелки и End, кнопки этапов и событий синхронизированы с URL', async ({
    page,
  }) => {
    await page.goto('/map');
    await slider(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\?date=1939-10$/);
    await page.keyboard.press('End');
    await expect(page).toHaveURL(/\?date=1945-09$/);
    await expect(stage(page)).toHaveAttribute('data-slice', 's5');
    await expect(page.locator('#map-event-title')).toHaveText('Капитуляция Японии');
    await expect(page.getByRole('button', { name: 'Следующее событие →' })).toBeDisabled();

    const stage1944 = page.getByRole('button', { name: /^1944/ });
    await stage1944.click();
    await expect(page).toHaveURL(/\?date=1944-06$/);
    await expect(stage1944).toHaveAttribute('aria-pressed', 'true');
    await expect(stage(page)).toHaveAttribute('data-slice', 's4');

    await page.goto('/map?event=invasion-of-poland');
    await page.getByRole('button', { name: 'Следующее событие →' }).click();
    await expect(page).toHaveURL('/map?event=dunkirk-evacuation');
    await page.getByRole('button', { name: '← Предыдущее событие' }).click();
    await expect(page).toHaveURL('/map?event=invasion-of-poland');
  });

  test('мусор в URL игнорируется; ?year= из старых ссылок понимается', async ({ page }) => {
    await page.goto('/map?date=1950-13&event=nope&period=1943');
    await expect(slider(page)).toHaveValue('0');
    await page.goto('/map?year=1943');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'январь 1943');
    await expect(stage(page)).toHaveAttribute('data-slice', 's3');
  });

  test('маркер на карте: клик по точке события пишет ?event=', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // jumpTo без перелёта
    // В июле 1942 карточка — у Сталинградской битвы: карта центрируется на ней
    await page.goto('/map?date=1942-07');
    await expect(page.locator('#map-event-title')).toHaveText('Сталинградская битва');
    const canvas = page.locator('.maplibregl-canvas');
    await expect(async () => {
      const box = await canvas.boundingBox();
      if (!box) throw new Error('нет холста карты');
      await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
      await expect(page).toHaveURL(/event=battle-of-stalingrad/, { timeout: 1000 });
    }).toPass({ timeout: 15_000 });
  });

  test('карточка: фото события или заглушка с координатами; «Перейти в зал» ведёт в главу', async ({
    page,
  }) => {
    await page.goto('/map?event=hiroshima');
    await expect(card(page).locator('img')).toHaveAttribute('src', /hiroshima-cloud/);
    await expect(card(page).getByRole('link', { name: /Перейти в зал/ })).toHaveAttribute(
      'href',
      '/nuclear#hiroshima',
    );
    expect(await seriousViolations(page)).toEqual([]);
    await page.goto('/map?event=pearl-harbor');
    await expect(card(page).locator('img')).toHaveCount(0);
    await expect(card(page)).toContainText('21.36° с. ш., 157.95° з. д.');
  });

  test('ссылки «Перейти в зал» всех событий ведут на существующие главы', async ({ page }) => {
    await page.goto('/map');
    await expect(list(page)).toHaveCount(19);
    const hrefs = new Set<string>();
    for (let i = 0; i < 19; i++) {
      await list(page).nth(i).getByRole('button').click();
      const href = await card(page)
        .getByRole('link', { name: /Перейти в зал/ })
        .getAttribute('href');
      if (href) hrefs.add(href);
    }
    for (const href of hrefs) {
      const [path, hash] = href.split('#');
      await page.goto(path ?? '/');
      await expect(page.getByRole('heading', { level: 1 }), href).toBeVisible();
      if (hash) await expect(page.locator(`#${hash}`), href).toHaveCount(1);
    }
  });

  test('карта из локальных файлов: подложка, территории, маска; без three и внешних запросов', async ({
    page,
  }) => {
    const external: string[] = [];
    const scripts: string[] = [];
    page.on('request', (r) => {
      const url = r.url();
      if (!url.startsWith('http://localhost') && !/^(data|blob):/.test(url)) external.push(url);
      if (url.endsWith('.js')) scripts.push(url);
    });
    const files = ['ne_110m_land', 'territories', 'ocean-mask'].map((name) =>
      page.waitForResponse((r) => r.url().endsWith(`/map/${name}.geojson`)),
    );
    await page.goto('/map');
    const canvas = page.locator('.maplibregl-canvas');
    await expect(canvas).toBeVisible();
    for (const f of files) expect((await f).status()).toBe(200);
    await expect(canvas).toHaveAttribute('aria-label', /Карта событий/);
    await expect(page.getByRole('button', { name: 'Приблизить' })).toBeVisible();
    await expect(page.getByText('Карта не загрузилась')).toHaveCount(0);
    expect(external).toEqual([]);
    expect(scripts.filter((u) => /three|fiber|TimelineCanvas|Scene/i.test(u))).toEqual([]);
  });
});
