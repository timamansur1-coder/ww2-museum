import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

// Тест обратимости scroll-сцены (план, 13.3): состояние в контрольных точках совпадает
// при прокрутке вперёд и назад, и после резкого рывка соответствует позиции.

const SCENE = '[data-scene="nuclear-drop"]';
const PARTS = [
  'grid',
  'plane',
  'contrail',
  'ground',
  'trajectory',
  'object',
  'cloud-0',
  'cloud-2',
  'cloud-4',
  'ring',
  'flash',
  'dim',
  'caption',
];
const POINTS = [0, 0.25, 0.5, 0.75, 1];
const PX = 1; // допуск по сдвигу, px
const OPACITY = 0.02;
const SCALE = 0.01;

type State = Record<string, { opacity: number; m: number[] }>;

/** opacity и матрица transform ключевых слоёв сцены. */
function readState(page: Page): Promise<State> {
  return page.evaluate(
    ({ scene, parts }) => {
      const out: Record<string, { opacity: number; m: number[] }> = {};
      for (const part of parts) {
        const el = document.querySelector(`${scene} [data-part="${part}"]`);
        if (!el) continue;
        const cs = getComputedStyle(el);
        const m = new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform);
        out[part] = { opacity: Number(cs.opacity), m: [m.a, m.b, m.c, m.d, m.e, m.f] };
      }
      return out;
    },
    { scene: SCENE, parts: PARTS },
  );
}

function diff(a: State, b: State, px = PX, opacity = OPACITY): string[] {
  const out: string[] = [];
  for (const [part, va] of Object.entries(a)) {
    const vb = b[part];
    if (!vb) {
      out.push(`${part}: нет`);
      continue;
    }
    if (Math.abs(va.opacity - vb.opacity) > opacity) {
      out.push(`${part}.opacity ${va.opacity} ≠ ${vb.opacity}`);
    }
    va.m.forEach((v, i) => {
      const tol = i >= 4 ? px : SCALE;
      if (Math.abs(v - (vb.m[i] ?? Infinity)) > tol) out.push(`${part}.m[${i}] ${v} ≠ ${vb.m[i]}`);
    });
  }
  return out;
}

/** Ждём, пока scrub (сглаживание 1 с) догонит позицию и слои перестанут меняться. */
async function settle(page: Page): Promise<State> {
  let prev = await readState(page);
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(150);
    const next = await readState(page);
    if (diff(prev, next, 0.01, 0.001).length === 0) return next;
    prev = next;
  }
  throw new Error('сцена не остановилась за 6 с');
}

async function scrollTo(page: Page, y: number) {
  await page.evaluate((top) => window.scrollTo(0, top), y);
}

/** Начало пина и длина сцены в px — по pin-spacer, который создаёт ScrollTrigger. */
async function sceneRange(page: Page) {
  return page.evaluate((scene) => {
    const el = document.querySelector<HTMLElement>(scene);
    const spacer = el?.parentElement;
    if (!el || !spacer?.classList.contains('pin-spacer')) throw new Error('сцена не закреплена');
    return {
      start: spacer.getBoundingClientRect().top + window.scrollY,
      distance: spacer.offsetHeight - el.offsetHeight,
    };
  }, SCENE);
}

test.describe('сцена nuclear-drop', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator(SCENE).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400); // общий отложенный ScrollTrigger.refresh()
  });

  test('длина пина: +=300% на десктопе, +=180% на мобильных', async ({ page }) => {
    const { distance } = await sceneRange(page);
    const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
    expect(distance).toBeCloseTo(height * (width >= 900 ? 3 : 1.8), -1);
  });

  test('обратимость: состояния вперёд и назад совпадают в точках 0/25/50/75/100%', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { start, distance } = await sceneRange(page);
    const forward: State[] = [];
    for (const p of POINTS) {
      await scrollTo(page, start + p * distance);
      forward.push(await settle(page));
    }

    await scrollTo(page, start + distance + 600);
    await settle(page);

    for (let i = POINTS.length - 1; i >= 0; i--) {
      await scrollTo(page, start + (POINTS[i] ?? 0) * distance);
      const back = await settle(page);
      const ahead = forward[i];
      if (!ahead) throw new Error('нет замера вперёд');
      expect(diff(ahead, back), `точка ${POINTS[i]}`).toEqual([]);
    }

    // Смысл кадров: в начале титр скрыт, в конце виден; вспышка не ярче 0.5
    expect(forward[0]?.caption?.opacity).toBeLessThan(OPACITY);
    expect(forward.at(-1)?.caption?.opacity).toBeGreaterThan(1 - OPACITY);
    for (const s of forward) expect(s.flash?.opacity ?? 0).toBeLessThanOrEqual(0.5 + OPACITY);
  });

  test('пик вспышки не выше 0.5 (WCAG 2.3.1)', async ({ page }) => {
    const { start, distance } = await sceneRange(page);
    await scrollTo(page, start + 0.49 * distance);
    const state = await settle(page);
    expect(state.flash?.opacity).toBeGreaterThan(0.3); // вспышка действительно есть
    expect(state.flash?.opacity).toBeLessThanOrEqual(0.5 + OPACITY);
  });

  test('резкий рывок вперёд и назад: после остановки состояние соответствует позиции', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const { start, distance } = await sceneRange(page);
    for (const p of [0, 0.25]) {
      const y = start + p * distance;
      await scrollTo(page, y);
      const before = await settle(page);

      await scrollTo(page, y + 3000);
      await page.waitForTimeout(100);
      await scrollTo(page, y);
      await page.waitForTimeout(100);

      expect(diff(before, await settle(page)), `рывок от ${p}`).toEqual([]);
    }
  });

  test('фокус на кнопке титра прокручивает к титру; axe на финальном кадре', async ({ page }) => {
    await page.getByRole('link', { name: 'Войти в зал «Ядерный проект»' }).focus();
    const state = await settle(page);
    expect(state.caption?.opacity).toBeGreaterThan(1 - OPACITY);

    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
  });
});

test.describe('сцена nuclear-drop при prefers-reduced-motion: reduce', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
  });

  test('статичный кадр: без пина, титр виден, вспышки нет', async ({ page }) => {
    await expect(page.locator(SCENE)).toHaveAttribute('data-variant', 'static');
    await expect(page.locator('.pin-spacer')).toHaveCount(0);
    const state = await readState(page);
    expect(state.caption?.opacity).toBe(1);
    expect(state.flash?.opacity).toBe(0);
    expect(state['cloud-2']?.opacity).toBe(1);
    expect(state.plane?.opacity).toBe(0);
    await expect(page.getByRole('link', { name: 'Войти в зал «Ядерный проект»' })).toBeVisible();
  });

  test('axe: 0 нарушений critical/serious', async ({ page }) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
  });
});
