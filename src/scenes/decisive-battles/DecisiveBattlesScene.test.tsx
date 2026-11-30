import { screen } from '@testing-library/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRouter } from '../../test/renderWithRouter';
import { DecisiveBattlesScene } from './DecisiveBattlesScene';
import { CAMPAIGNS, DECISIVE_BATTLES_ID, DECISIVE_BATTLES_LABELS } from './timeline';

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

const renderScene = () => renderWithRouter('/', <DecisiveBattlesScene />);

describe('DecisiveBattlesScene', () => {
  it('графика скрыта, рядом описание; список всех кампаний и ссылка в зал «Война»', () => {
    const { container } = renderScene();
    const section = screen.getByRole('region', { name: 'Решающие сражения' });
    expect(
      container.querySelector('[data-part="vehicles"]')?.closest('[aria-hidden="true"]'),
    ).not.toBeNull();
    expect(section.textContent).toContain('без сцен ранений и гибели');
    const items = screen.getByRole('list', { name: 'Кампании' }).querySelectorAll('li');
    expect([...items].map((li) => li.lastElementChild?.textContent)).toEqual([...CAMPAIGNS]);
    expect(screen.getByRole('link', { name: /Перейти в зал/ }).getAttribute('href')).toBe('/war');
  });

  it('один мастер-таймлайн длиной 100 с метками входа, кампаний и выхода', () => {
    const { unmount } = renderScene();
    const st = ScrollTrigger.getById(DECISIVE_BATTLES_ID);
    expect(ScrollTrigger.getAll()).toHaveLength(1);
    expect(st?.animation?.duration()).toBe(100);
    const labels = (st?.animation as gsap.core.Timeline | undefined)?.labels;
    expect(labels).toEqual(DECISIVE_BATTLES_LABELS);
    expect(Object.keys(labels ?? {})).toHaveLength(CAMPAIGNS.length + 2);
    unmount();
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });

  it('при reduced motion — статичная композиция без ScrollTrigger', () => {
    motion.reduced = true;
    const { container } = renderScene();
    expect(container.querySelector('[data-scene]')?.getAttribute('data-variant')).toBe('static');
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });
});
