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
    const section = screen.getByRole('region', { name: 'Пять решающих кампаний' });
    expect(
      container.querySelector('[data-part="vehicles"]')?.closest('[aria-hidden="true"]'),
    ).not.toBeNull();
    expect(section.textContent).toContain('без сцен ранений и гибели');
    const items = screen.getByRole('list', { name: 'Кампании' }).querySelectorAll('li');
    expect([...items].map((li) => li.children[1]?.textContent)).toEqual(
      CAMPAIGNS.map((c) => c.name),
    );
    expect(screen.getByRole('link', { name: /Перейти в зал/ }).getAttribute('href')).toBe('/war');
  });

  it('в слайде: даты и тезис кампании из реестра событий и ссылка на главу /war#campaign-<id>', () => {
    renderScene();
    const items = [...screen.getByRole('list', { name: 'Кампании' }).querySelectorAll('li')];
    // В тестах (не production) показываются и непроверенные события — как selectPublished
    expect(items[0]?.textContent).toContain('30 сентября 1941 — 20 апреля 1942');
    expect(items[1]?.textContent).toContain('3–7 июня 1942');
    expect(items[3]?.textContent).toContain('5 июля — 23 августа 1943');
    CAMPAIGNS.forEach((c, i) => {
      expect(items[i]?.querySelector('a')?.getAttribute('href')).toBe(`/war#campaign-${c.id}`);
    });
  });

  it('у каждой кампании своя группа графики art-i, и только она видна в окне кампании', () => {
    const { container } = renderScene();
    for (let i = 0; i < CAMPAIGNS.length; i++) {
      expect(container.querySelectorAll(`[data-part="art-${i}"]`).length).toBeGreaterThan(2);
    }
    const tl = ScrollTrigger.getById(DECISIVE_BATTLES_ID)?.animation as gsap.core.Timeline;
    tl.progress((12 + 16 * 2 + 8) / 100); // середина окна кампании 2
    const opacity = (i: number) =>
      Number(
        (container.querySelector(`[data-part="art-${i}"]`) as SVGElement | null)?.style.opacity,
      );
    expect(opacity(2)).toBe(1);
    for (const i of [0, 1, 3, 4]) expect(opacity(i)).toBe(0);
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
