import { act, render, screen } from '@testing-library/react';
import { gsap } from 'gsap';
import { StrictMode, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionProvider, useMotion } from './MotionProvider';

const lenis = vi.hoisted(() => ({
  created: 0,
  destroyed: 0,
  unsubscribed: 0,
  stopped: false,
  options: {} as Record<string, unknown>,
}));

vi.mock('lenis', () => ({
  default: class {
    constructor(options: Record<string, unknown>) {
      lenis.created++;
      lenis.options = options;
    }
    stop() {
      lenis.stopped = true;
    }
    start() {
      lenis.stopped = false;
    }
    on() {
      return () => {
        lenis.unsubscribed++;
      };
    }
    raf() {}
    destroy() {
      lenis.destroyed++;
    }
  },
}));

/** Управляемый matchMedia: можно переключить предпочтение «на лету». */
function mockReducedMotion(initial: boolean) {
  let reduced = initial;
  const listeners = new Set<() => void>();
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        get matches() {
          return reduced;
        },
        media: query,
        addEventListener: (_: string, l: () => void) => listeners.add(l),
        removeEventListener: (_: string, l: () => void) => listeners.delete(l),
      }) as unknown as MediaQueryList,
  );
  return {
    listeners,
    set(value: boolean) {
      reduced = value;
      listeners.forEach((l) => l());
    },
  };
}

function Probe() {
  const { reduced } = useMotion();
  return <p>reduced={String(reduced)}</p>;
}

// Колбэки, которые сейчас висят на gsap.ticker из-за провайдера.
// Счётчики вызовов не подходят: gsap.ticker.add сам внутри вызывает remove.
const activeTicks = new Set<unknown>();

beforeEach(() => {
  Object.assign(lenis, { created: 0, destroyed: 0, unsubscribed: 0, stopped: false, options: {} });
  activeTicks.clear();
  const { add, remove } = gsap.ticker;
  vi.spyOn(gsap.ticker, 'add').mockImplementation((fn, ...rest) => {
    const result = add.call(gsap.ticker, fn, ...rest);
    activeTicks.add(fn);
    return result;
  });
  vi.spyOn(gsap.ticker, 'remove').mockImplementation((fn) => {
    activeTicks.delete(fn);
    remove.call(gsap.ticker, fn);
  });
});

afterEach(() => vi.restoreAllMocks());

const renderProvider = () =>
  render(
    <StrictMode>
      <MotionProvider>
        <Probe />
      </MotionProvider>
    </StrictMode>,
  );

describe('MotionProvider', () => {
  it('при prefers-reduced-motion не создаёт Lenis и не трогает ticker', () => {
    mockReducedMotion(true);
    renderProvider();
    expect(screen.getByText(/reduced=true/)).toBeTruthy();
    expect(lenis.created).toBe(0);
    expect(gsap.ticker.add).not.toHaveBeenCalled();
  });

  it('в StrictMode создаёт Lenis и полностью очищает всё при размонтировании', () => {
    const media = mockReducedMotion(false);
    const { unmount } = renderProvider();
    expect(lenis.created).toBeGreaterThan(0);
    // После двойного вызова эффекта StrictMode живым остаётся ровно один экземпляр
    expect(lenis.created - lenis.destroyed).toBe(1);

    unmount();
    expect(lenis.destroyed).toBe(lenis.created);
    expect(lenis.unsubscribed).toBe(lenis.created);
    expect(gsap.ticker.add).toHaveBeenCalled();
    expect(activeTicks.size).toBe(0);
    expect(media.listeners.size).toBe(0);
  });

  it('при включении reduced motion «на лету» уничтожает Lenis', () => {
    const media = mockReducedMotion(false);
    renderProvider();
    expect(activeTicks.size).toBe(1);
    act(() => media.set(true));
    expect(screen.getByText(/reduced=true/)).toBeTruthy();
    expect(lenis.destroyed).toBe(lenis.created);
    expect(activeTicks.size).toBe(0);
  });

  it('Lenis создаётся без перехвата тач-скролла (syncTouch: false)', () => {
    mockReducedMotion(false);
    renderProvider();
    expect(lenis.options).toMatchObject({ autoRaf: false, syncTouch: false });
  });

  it('lockScroll: вложенные блокировки, скролл возвращается после снятия всех', () => {
    mockReducedMotion(false);
    const api: { lockScroll?: () => () => void } = {};
    function Locker() {
      const { lockScroll } = useMotion();
      useEffect(() => {
        api.lockScroll = lockScroll;
      }, [lockScroll]);
      return null;
    }
    render(
      <MotionProvider>
        <Locker />
      </MotionProvider>,
    );
    const lockScroll = () => api.lockScroll?.() ?? (() => {});
    const html = document.documentElement;

    const releaseA = lockScroll();
    const releaseB = lockScroll();
    expect(lenis.stopped).toBe(true);
    expect(html.style.overflow).toBe('hidden');

    releaseA();
    releaseA(); // повторный вызов не снимает чужую блокировку
    expect(lenis.stopped).toBe(true);

    releaseB();
    expect(lenis.stopped).toBe(false);
    expect(html.style.overflow).toBe('');
  });

  it('useMotion вне провайдера — понятная ошибка', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/MotionProvider/);
  });
});
