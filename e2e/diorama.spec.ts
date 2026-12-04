import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

// 3D-диорама «Пять решающих кампаний» (Этап 5.5): без WebGL и при reduced motion —
// 2D-кадр (SVG-гравюра), чанк three не запрашивается.

const SCENE = '[data-scene="decisive-battles"]';

function collectScripts(page: Page) {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('.js')) scripts.push(r.url());
  });
  return scripts;
}

/** Прокрутка до сцены и немного дальше: IntersectionObserver успевает сработать. */
async function reachScene(page: Page) {
  await page.goto('/');
  await page.locator(SCENE).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(800);
}

test('без WebGL: 2D-кадр сцены, без холста и без чанка three', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error — подмена для теста: WebGL недоступен, 2D-контекст работает как обычно
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (type.startsWith('webgl')) return null;
      return original.call(this, type, ...rest);
    };
  });
  const scripts = collectScripts(page);
  await reachScene(page);
  await expect(page.locator(`${SCENE} canvas`)).toHaveCount(0);
  await expect(page.locator(`${SCENE} [data-part="sky"]`)).toBeVisible();
  expect(scripts.filter((u) => /Diorama|three|fiber/i.test(u))).toEqual([]);
});

test('reduced motion: статичный кадр, без холста и без чанка three', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const scripts = collectScripts(page);
  await reachScene(page);
  await expect(page.locator(SCENE)).toHaveAttribute('data-variant', 'static');
  await expect(page.locator(`${SCENE} canvas`)).toHaveCount(0);
  expect(scripts.filter((u) => /Diorama|three|fiber/i.test(u))).toEqual([]);
});

test('с WebGL: холст макета появляется у сцены и исчезает при уходе со страницы', async ({
  page,
}) => {
  await page.goto('/');
  // Та же проверка, что в сцене: аппаратный WebGL2, не программный рендерер
  const webgl = await page.evaluate(() => {
    const gl = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl?.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    return !!gl && !/swiftshader|llvmpipe|software/i.test(renderer);
  });
  test.skip(!webgl, 'WebGL здесь программный — сцена остаётся в 2D (проверено выше)');
  await reachScene(page);
  await expect(page.locator(`${SCENE} canvas`)).toHaveCount(1);
  // Переход внутри приложения (без перезагрузки): холст должен размонтироваться
  await page.getByRole('link', { name: 'Открыть карту и хронологию' }).first().click();
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.locator(`${SCENE} canvas`)).toHaveCount(0);
});
