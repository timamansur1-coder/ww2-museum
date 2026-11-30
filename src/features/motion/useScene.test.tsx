import { render } from '@testing-library/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { StrictMode, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SceneBoundary } from './SceneBoundary';
import { getScenes } from './sceneRegistry';
import { REFRESH_DEBOUNCE_MS, useScene } from './useScene';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('./MotionProvider', () => ({ useMotion: () => motion }));

interface SceneProps {
  id: string;
  build: (scope: HTMLElement) => void;
}

function Scene({ id, build }: SceneProps) {
  const ref = useRef<HTMLDivElement>(null);
  useScene(id, ref, () => {
    if (ref.current) build(ref.current);
  });
  return (
    <div ref={ref} data-testid={id}>
      <div className="box" />
    </div>
  );
}

const boxOf = (id: string, container: HTMLElement) =>
  container.querySelector(`[data-testid="${id}"] .box`);

beforeEach(() => {
  motion.reduced = false;
  vi.useFakeTimers();
  vi.spyOn(ScrollTrigger, 'refresh').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useScene', () => {
  it('в StrictMode оставляет один живой контекст и полностью откатывает его при размонтировании', () => {
    const build = vi.fn(() => {
      gsap.to('.box', { x: 100, duration: 1 }); // селектор без scope задел бы обе сцены
    });
    const { container, unmount } = render(
      <StrictMode>
        <Scene id="a" build={build} />
        <Scene id="b" build={build} />
      </StrictMode>,
    );

    // Каждая сцена анимирует только свой .box, а после двойного монтирования твин один
    expect(gsap.getTweensOf(boxOf('a', container)).length).toBe(1);
    expect(gsap.getTweensOf(boxOf('b', container)).length).toBe(1);
    expect(getScenes().map((s) => s.id)).toEqual(['a', 'b']);

    const boxA = boxOf('a', container);
    unmount();
    expect(gsap.getTweensOf(boxA).length).toBe(0);
    expect(getScenes()).toEqual([]);
  });

  it('при reduced motion не создаёт gsap.context, таймлайн и запись в реестре', () => {
    motion.reduced = true;
    const contextSpy = vi.spyOn(gsap, 'context');
    const build = vi.fn();
    render(<Scene id="a" build={build} />);

    expect(build).not.toHaveBeenCalled();
    expect(contextSpy).not.toHaveBeenCalled();
    expect(getScenes()).toEqual([]);
    vi.runAllTimers();
    expect(ScrollTrigger.refresh).not.toHaveBeenCalled();
  });

  it('один отложенный refresh на все сцены и refreshPriority по порядку на странице', () => {
    const build = (scope: HTMLElement) => {
      ScrollTrigger.create({ trigger: scope, start: 'top top', end: '+=100%' });
    };
    const { unmount } = render(
      <>
        <Scene id="a" build={build} />
        <Scene id="b" build={build} />
      </>,
    );
    expect(ScrollTrigger.refresh).not.toHaveBeenCalled();

    vi.advanceTimersByTime(REFRESH_DEBOUNCE_MS);
    expect(ScrollTrigger.refresh).toHaveBeenCalledTimes(1);
    const priorities = ScrollTrigger.getAll().map((st) => st.vars.refreshPriority);
    expect(priorities.sort()).toEqual([1, 2]);
    const first = ScrollTrigger.getAll().find((st) => st.vars.refreshPriority === 2);
    expect((first?.trigger as HTMLElement | undefined)?.dataset.testid).toBe('a');

    unmount();
    expect(ScrollTrigger.getAll()).toEqual([]);
  });

  it('ошибка в build: созданное откатывается, SceneBoundary показывает статичный кадр', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container, getByText } = render(
      <SceneBoundary fallback={<p>Статичный кадр</p>}>
        <Scene
          id="broken"
          build={(scope) => {
            ScrollTrigger.create({ trigger: scope });
            throw new Error('сбой сцены');
          }}
        />
      </SceneBoundary>,
    );
    expect(getByText('Статичный кадр')).toBeTruthy();
    expect(container.querySelector('[data-testid="broken"]')).toBeNull();
    expect(ScrollTrigger.getAll()).toEqual([]);
    expect(getScenes()).toEqual([]);
    // GSAP не остался «внутри» упавшей сцены: новые твины не попадут в откатанный контекст
    const core = gsap.core as unknown as { context: () => unknown };
    expect(core.context()).toBeFalsy();
  });

  it('функция очистки, которую вернула build, вызывается при размонтировании', () => {
    const cleanup = vi.fn();
    function WithCleanup() {
      const ref = useRef<HTMLDivElement>(null);
      useScene('c', ref, () => cleanup);
      return <div ref={ref} />;
    }
    const { unmount } = render(<WithCleanup />);
    expect(cleanup).not.toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});
