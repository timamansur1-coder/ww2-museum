import { screen } from '@testing-library/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRouter } from '../../test/renderWithRouter';
import { NuclearDropScene } from './NuclearDropScene';
import { NUCLEAR_DROP_ID, NUCLEAR_DROP_LABELS } from './timeline';

const motion = vi.hoisted(() => ({ reduced: false, lenis: { current: null } }));
vi.mock('../../features/motion/MotionProvider', () => ({
  useMotion: () => motion,
  MotionProvider: ({ children }: { children: ReactNode }) => children,
}));

beforeEach(() => {
  motion.reduced = false;
  vi.spyOn(ScrollTrigger, 'refresh').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const renderScene = () => renderWithRouter('/', <NuclearDropScene />);

describe('NuclearDropScene', () => {
  it('графика скрыта от скринридеров, рядом текстовое описание, титр с переходом в зал', () => {
    const { container } = renderScene();
    const section = screen.getByRole('region', { name: 'Ядерный проект' });
    expect(container.querySelector('[data-part="grid"]')?.closest('[aria-hidden="true"]')).toBe(
      container.querySelector('[aria-hidden="true"]'),
    );
    expect(section.textContent).toContain('Условная графика');
    expect(screen.getByText('6 и 9 августа 1945')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Войти в зал/ }).getAttribute('href')).toBe('/nuclear');
  });

  it('один мастер-таймлайн с пятью метками и одним ScrollTrigger; всё убирается при размонтировании', () => {
    const { unmount } = renderScene();
    const st = ScrollTrigger.getById(NUCLEAR_DROP_ID);
    expect(ScrollTrigger.getAll()).toHaveLength(1);
    expect(st?.animation?.duration()).toBe(100);
    expect((st?.animation as gsap.core.Timeline | undefined)?.labels).toEqual(NUCLEAR_DROP_LABELS);
    unmount();
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });

  it('при reduced motion — статичный кадр без ScrollTrigger', () => {
    motion.reduced = true;
    const { container } = renderScene();
    expect(container.querySelector('[data-scene]')?.getAttribute('data-variant')).toBe('static');
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });
});
