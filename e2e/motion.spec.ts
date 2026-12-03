import { expect, test } from './fixtures';

test.describe('обычный режим движения', () => {
  test('Lenis активен, зерно анимируется', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/\blenis\b/);
    await expect(page.locator('canvas[aria-hidden="true"]')).toHaveAttribute(
      'data-animating',
      'true',
    );
  });
});

test.describe('prefers-reduced-motion: reduce', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('Lenis не создаётся, зерно статично, переходы отключены', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);
    await expect(page.locator('canvas[aria-hidden="true"]')).toHaveAttribute(
      'data-animating',
      'false',
    );
    const durations = await page
      .getByRole('navigation', { name: 'Начать осмотр' })
      .getByRole('link')
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(durations.split(',').every((d) => parseFloat(d) === 0)).toBe(true);
  });

  test('переключение настройки «на лету» выключает Lenis', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/\blenis\b/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);
    await expect(page.locator('canvas[aria-hidden="true"]')).toHaveAttribute(
      'data-animating',
      'false',
    );
  });
});
