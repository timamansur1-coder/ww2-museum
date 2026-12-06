import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

// Тест обратимости scroll-сцен (план, 13.3): состояние в контрольных точках совпадает
// при прокрутке вперёд и назад, после резкого рывка соответствует позиции,
// и две закреплённые сцены подряд на главной не конфликтуют.

interface SceneSpec {
  id: string;
  parts: string[];
  /** Длина пина в высотах экрана: десктоп (≥ 900px) и мобильный */
  length: { desktop: number; mobile: number };
  cta: string;
  /** Часть, которая скрыта в начале сцены и видна в конце */
  revealed: string;
  flashPeak: number;
}

const NUCLEAR: SceneSpec = {
  id: 'nuclear-drop',
  parts: [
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
  ],
  length: { desktop: 3, mobile: 1.8 },
  cta: 'Войти в зал «Ядерный проект»',
  revealed: 'caption',
  flashPeak: 0.5,
};

const BATTLES: SceneSpec = {
  id: 'decisive-battles',
  parts: [
    'sky',
    'smoke',
    'ridge',
    'vehicles',
    'infantry',
    'foreground',
    'flash',
    'title',
    'slide-0',
    'slide-2',
    'slide-4',
    'cta',
  ],
  length: { desktop: 4, mobile: 2.4 },
  cta: 'Перейти в зал «Война 1939–1945»',
  revealed: 'cta',
  flashPeak: 0.25,
};

const POINTS = [0, 0.25, 0.5, 0.75, 1];
const PX = 1; // допуск по сдвигу, px
const OPACITY = 0.02;
const SCALE = 0.01;
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

type State = Record<string, { opacity: number; m: number[] }>;

/** opacity и матрица transform ключевых слоёв сцен; ключ — «сцена/слой». */
function readState(page: Page, scenes: SceneSpec[]): Promise<State> {
  return page.evaluate(
    (list) => {
      const out: Record<string, { opacity: number; m: number[] }> = {};
      for (const { id, parts } of list) {
        for (const part of parts) {
          const el = document.querySelector(`[data-scene="${id}"] [data-part="${part}"]`);
          if (!el) continue;
          const cs = getComputedStyle(el);
          const m = new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform);
          out[`${id}/${part}`] = {
            opacity: Number(cs.opacity),
            m: [m.a, m.b, m.c, m.d, m.e, m.f],
          };
        }
      }
      return out;
    },
    scenes.map(({ id, parts }) => ({ id, parts })),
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

/** Ждёт n кадров, которые браузер действительно нарисовал (rAF), а не n миллисекунд. */
function frames(page: Page, n: number) {
  return page.evaluate(
    (k) =>
      new Promise<void>((done) => {
        let i = 0;
        const step = () => (++i >= k ? done() : requestAnimationFrame(step));
        requestAnimationFrame(step);
      }),
    n,
  );
}

/**
 * Ждём, пока Lenis и scrub (сглаживание 1 с) догонят позицию и слои перестанут меняться.
 * Между замерами — кадры, а не таймер: при долгом кадре (тяжёлая 3D-сцена) анимация стоит,
 * и два замера по таймеру могут совпасть посреди сглаживания. Сцена считается остановившейся
 * после двух неизменных сравнений подряд. (Застревание вспышки на 0,26 вызывали устаревшие
 * координаты ScrollTrigger — исправлено в useScene.ts, пересчёт при смене высоты страницы.)
 */
async function settle(page: Page, scenes: SceneSpec[]): Promise<State> {
  let prev = await readState(page, scenes);
  let still = 0;
  for (let i = 0; i < 60; i++) {
    await frames(page, 10);
    const next = await readState(page, scenes);
    still = diff(prev, next, 0.01, 0.001).length === 0 ? still + 1 : 0;
    if (still >= 2) return next;
    prev = next;
  }
  throw new Error('сцены не остановились за 600 кадров');
}

async function scrollTo(page: Page, y: number) {
  await page.evaluate((top) => window.scrollTo(0, top), y);
}

/** Начало пина и длина сцены в px — по pin-spacer, который создаёт ScrollTrigger. */
async function sceneRange(page: Page, scene: SceneSpec) {
  return page.evaluate((id) => {
    const el = document.querySelector<HTMLElement>(`[data-scene="${id}"]`);
    const spacer = el?.parentElement;
    if (!el || !spacer?.classList.contains('pin-spacer')) throw new Error(`${id} не закреплена`);
    return {
      start: spacer.getBoundingClientRect().top + window.scrollY,
      distance: spacer.offsetHeight - el.offsetHeight,
      height: el.offsetHeight,
    };
  }, scene.id);
}

async function expectNoSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
}

async function openHome(page: Page) {
  await page.goto('/');
  await page.locator(`[data-scene="${BATTLES.id}"]`).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400); // общий отложенный ScrollTrigger.refresh()
}

for (const scene of [NUCLEAR, BATTLES]) {
  test.describe(`сцена ${scene.id}`, () => {
    test.beforeEach(async ({ page }) => openHome(page));

    test('длина пина зависит от ширины экрана', async ({ page }) => {
      const { distance } = await sceneRange(page, scene);
      const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
      const k = width >= 900 ? scene.length.desktop : scene.length.mobile;
      expect(distance).toBeCloseTo(height * k, -1);
    });

    test('обратимость: состояния вперёд и назад совпадают в точках 0/25/50/75/100%', async ({
      page,
    }) => {
      test.setTimeout(90_000);
      const { start, distance } = await sceneRange(page, scene);
      const forward: State[] = [];
      for (const p of POINTS) {
        await scrollTo(page, start + p * distance);
        forward.push(await settle(page, [scene]));
      }

      await scrollTo(page, start + distance + 600);
      await settle(page, [scene]);

      for (let i = POINTS.length - 1; i >= 0; i--) {
        await scrollTo(page, start + (POINTS[i] ?? 0) * distance);
        const back = await settle(page, [scene]);
        const ahead = forward[i];
        if (!ahead) throw new Error('нет замера вперёд');
        expect(diff(ahead, back), `точка ${POINTS[i]}`).toEqual([]);
      }

      // Смысл кадров: финальный титр скрыт в начале и виден в конце; вспышки не ярче предела
      const revealed = `${scene.id}/${scene.revealed}`;
      expect(forward[0]?.[revealed]?.opacity).toBeLessThan(OPACITY);
      expect(forward.at(-1)?.[revealed]?.opacity).toBeGreaterThan(1 - OPACITY);
      for (const s of forward) {
        expect(s[`${scene.id}/flash`]?.opacity ?? 0).toBeLessThanOrEqual(scene.flashPeak + OPACITY);
      }
    });

    test('резкий рывок вперёд и назад: после остановки состояние соответствует позиции', async ({
      page,
    }) => {
      test.setTimeout(60_000);
      const { start, distance } = await sceneRange(page, scene);
      for (const p of [0, 0.25]) {
        const y = start + p * distance;
        await scrollTo(page, y);
        const before = await settle(page, [scene]);

        await scrollTo(page, y + 3000);
        await page.waitForTimeout(100);
        await scrollTo(page, y);
        await page.waitForTimeout(100);

        expect(diff(before, await settle(page, [scene])), `рывок от ${p}`).toEqual([]);
      }
    });

    test('фокус на ссылке титра прокручивает к концу сцены; axe на финальном кадре', async ({
      page,
    }) => {
      await page.getByRole('link', { name: scene.cta }).focus();
      const state = await settle(page, [scene]);
      expect(state[`${scene.id}/${scene.revealed}`]?.opacity).toBeGreaterThan(1 - OPACITY);
      await expectNoSeriousAxe(page);
    });
  });
}

test.describe('сцена nuclear-drop: вспышка', () => {
  test('пик не выше 0.5 (WCAG 2.3.1)', async ({ page }) => {
    await openHome(page);
    const { start, distance } = await sceneRange(page, NUCLEAR);
    await scrollTo(page, start + 0.49 * distance);
    const state = await settle(page, [NUCLEAR]);
    const flash = state['nuclear-drop/flash']?.opacity;
    expect(flash).toBeGreaterThan(0.3); // вспышка действительно есть
    expect(flash).toBeLessThanOrEqual(0.5 + OPACITY);
  });
});

test.describe('сцена decisive-battles: смена кампаний', () => {
  test('в каждом окне кампании видна только её подпись', async ({ page }) => {
    test.setTimeout(60_000);
    await openHome(page);
    const { start, distance } = await sceneRange(page, BATTLES);
    // Середины окон кампаний 0, 2 и 4 (таймлайн: старт 12 + 16·i, длина 16 из 100)
    for (const i of [0, 2, 4]) {
      await scrollTo(page, start + ((12 + 16 * i + 8) / 100) * distance);
      const state = await settle(page, [BATTLES]);
      for (const j of [0, 2, 4]) {
        const opacity = state[`decisive-battles/slide-${j}`]?.opacity ?? -1;
        if (j === i) expect(opacity, `кампания ${j}`).toBeGreaterThan(1 - OPACITY);
        else expect(opacity, `кампания ${j} в окне ${i}`).toBeLessThan(OPACITY);
      }
    }
  });
});

test.describe('сцена decisive-battles: переключатель кампаний', () => {
  test('кнопка кампании прокручивает к её окну, видна только её подпись', async ({ page }) => {
    test.setTimeout(60_000);
    await openHome(page);
    const { start, distance } = await sceneRange(page, BATTLES);
    await scrollTo(page, start);
    const switcher = page.getByRole('navigation', { name: 'Переключатель кампаний' });
    await expect(switcher.getByRole('button')).toHaveCount(5);
    // С клавиатуры: Tab-фокус на кнопке и Enter
    const kursk = switcher.getByRole('button', { name: 'Показать кампанию: Курск' });
    await kursk.focus();
    await page.keyboard.press('Enter');
    // Середина окна кампании 3: старт 12 + 16·3 + 8 = 68% длины сцены
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(start + 0.6 * distance);
    const state = await settle(page, [BATTLES]);
    expect(state['decisive-battles/slide-4']?.opacity).toBeLessThan(OPACITY);
    expect(state['decisive-battles/slide-2']?.opacity).toBeLessThan(OPACITY);
    const slide3 = await page
      .locator('[data-part="slide-3"]')
      .evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(slide3).toBeGreaterThan(1 - OPACITY);
    // Скринридеру: нажатая кнопка и объявление о смене кампании
    await expect(kursk).toHaveAttribute('aria-pressed', 'true');
    await expect(switcher.getByRole('button', { pressed: true })).toHaveCount(1);
    await expect(page.locator('[data-live]')).toHaveText('Кампания 4 из 5: Курская битва');
  });
});

test.describe('сцена decisive-battles: переключатель на выходе', () => {
  test('гаснет к концу сцены (не наезжает на «Атомную эру») и возвращается при прокрутке назад', async ({
    page,
  }) => {
    await openHome(page);
    const { start, distance } = await sceneRange(page, BATTLES);
    const nav = page.locator('[data-part="switcher"]');
    const opacity = () => nav.evaluate((el) => Number(getComputedStyle(el).opacity));
    await scrollTo(page, start + distance);
    await expect.poll(opacity).toBeLessThan(OPACITY);
    await scrollTo(page, start + 0.5 * distance);
    await expect.poll(opacity).toBeGreaterThan(1 - OPACITY);
  });
});

test.describe('две закреплённые сцены подряд', () => {
  test('пины не пересекаются, проход вперёд и назад через обе сцены обратим', async ({ page }) => {
    test.setTimeout(120_000);
    await openHome(page);
    // Порядок на главной (Этап 5.4): сначала «Пять решающих кампаний», затем «Атомная эра»
    const battles = await sceneRange(page, BATTLES);
    const nuclear = await sceneRange(page, NUCLEAR);

    // Вторая сцена начинается только после того, как первая отпущена и ушла с экрана
    expect(nuclear.start).toBeGreaterThanOrEqual(
      battles.start + battles.distance + battles.height - 1,
    );

    const both = [BATTLES, NUCLEAR];
    const stops = [
      ...[0, 0.5, 1].map((p) => battles.start + p * battles.distance),
      ...[0, 0.5, 1].map((p) => nuclear.start + p * nuclear.distance),
    ];
    const forward: State[] = [];
    for (const y of stops) {
      await scrollTo(page, y);
      forward.push(await settle(page, both));
    }
    for (let i = stops.length - 1; i >= 0; i--) {
      await scrollTo(page, stops[i] ?? 0);
      const back = await settle(page, both);
      expect(diff(forward[i] ?? {}, back), `остановка ${i}`).toEqual([]);
    }

    // Рывок через обе сцены и обратно
    await scrollTo(page, nuclear.start + nuclear.distance);
    await page.waitForTimeout(100);
    await scrollTo(page, stops[0] ?? 0);
    expect(diff(forward[0] ?? {}, await settle(page, both)), 'рывок через обе').toEqual([]);
  });
});

test.describe('сцены при prefers-reduced-motion: reduce', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
  });

  test('статичные кадры: без пинов, титры и ссылки видны, вспышек нет', async ({ page }) => {
    await expect(page.locator('.pin-spacer')).toHaveCount(0);
    for (const scene of [NUCLEAR, BATTLES]) {
      await expect(page.locator(`[data-scene="${scene.id}"]`)).toHaveAttribute(
        'data-variant',
        'static',
      );
      await expect(page.getByRole('link', { name: scene.cta })).toBeVisible();
    }
    const state = await readState(page, [NUCLEAR, BATTLES]);
    expect(state['nuclear-drop/caption']?.opacity).toBe(1);
    expect(state['nuclear-drop/flash']?.opacity).toBe(0);
    expect(state['nuclear-drop/cloud-2']?.opacity).toBe(1);
    expect(state['nuclear-drop/plane']?.opacity).toBe(0);
    expect(state['decisive-battles/flash']?.opacity).toBe(0);
    // Текстовый список всех кампаний виден целиком; переключателя нет — прокручивать нечего
    await expect(page.getByRole('list', { name: 'Кампании' }).getByRole('listitem')).toHaveCount(5);
    await expect(page.getByRole('navigation', { name: 'Переключатель кампаний' })).toHaveCount(0);
    for (const i of [0, 2, 4]) expect(state[`decisive-battles/slide-${i}`]?.opacity).toBe(1);
  });

  test('axe: 0 нарушений critical/serious', async ({ page }) => {
    await expectNoSeriousAxe(page);
  });
});
