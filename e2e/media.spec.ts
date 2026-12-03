import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

// Архивные фотографии залов и портреты «Личностей» (F4-04): каждая реально загружается,
// у каждой подпись с лицензией и ссылкой на страницу файла, axe без critical/serious.
const PAGES = [
  // F5-04: витрина «Экспозиция музея» — по снимку 1939–1945 гг. на раздел
  { path: '/', images: 6 },
  // F5-02: + портреты лидеров в главе «Главные личности»
  { path: '/war', images: 11 },
  // + письмо Эйнштейна, Лос-Аламос, Нагасаки и портреты Оппенгеймера и Курчатова в маргиналиях
  { path: '/nuclear', images: 8 },
  { path: '/holocaust', images: 6 },
  // 4 снимка зала + портреты Панфилова, Шопокова, Пасько и Таранчиева в справках
  { path: '/kyrgyzstan', images: 8 },
  { path: '/figures', images: 18 },
] as const;

for (const p of PAGES) {
  test(`${p.path}: ${p.images} фото загружаются, у каждого подпись и лицензия, axe чист`, async ({
    page,
  }) => {
    const broken: string[] = [];
    page.on('requestfailed', (r) => {
      if (r.url().includes('/images/')) broken.push(`failed ${r.url()}`);
    });
    page.on('response', (r) => {
      if (r.url().includes('/images/') && r.status() >= 400)
        broken.push(`${r.status()} ${r.url()}`);
    });

    await page.goto(p.path);
    await page.getByRole('heading', { level: 1 }).waitFor();
    const images = page.locator('main figure img');
    await expect(images).toHaveCount(p.images);

    // Ленивые изображения: прокручиваем к каждому и ждём, пока оно декодируется
    for (const img of await images.all()) {
      await expect(img).toHaveAttribute('loading', 'lazy');
      await expect(img).toHaveAttribute('width', /^\d+$/);
      await expect(img).toHaveAttribute('height', /^\d+$/);
      await expect(img).toHaveAttribute('alt', /\S/);
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth))
        .toBeGreaterThan(0);
    }

    // Только подписи к снимкам: цитата Quote — тоже <figure>, но без <img>
    const captions = page.locator('main figure:has(img) figcaption');
    await expect(captions).toHaveCount(p.images);
    for (const caption of await captions.all()) {
      await expect(caption).toContainText(/Лицензия: (Общественное достояние|CC BY)/);
      await expect(
        caption.getByRole('link', { name: 'Страница файла на Wikimedia Commons' }),
      ).toHaveAttribute('href', /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
    expect(broken).toEqual([]);

    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    const serious = violations
      .filter((v) => v.impact === 'critical' || v.impact === 'serious')
      .map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    expect(serious).toEqual([]);
  });
}

test('/figures: без лицензированного портрета — штатный плейсхолдер', async ({ page }) => {
  await page.goto('/figures?category=heroes-and-science');
  for (const name of [
    'Чолпонбай Тулебердиев',
    'Дайыр Асанов',
    'Калыйнур Усенбеков',
    'Токтогон Алтыбасарова',
  ]) {
    const card = page.getByRole('article', { name });
    await expect(card).toContainText('Без фотографии');
    await expect(card.locator('img')).toHaveCount(0);
  }
});
