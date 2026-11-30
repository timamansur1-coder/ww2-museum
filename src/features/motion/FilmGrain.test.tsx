import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FilmGrain } from './FilmGrain';
import { MotionProvider } from './MotionProvider';

vi.mock('lenis', () => ({
  default: class {
    on() {
      return () => {};
    }
    raf() {}
    destroy() {}
  },
}));

// Минимальный 2D-контекст: FilmGrain нужны только эти методы.
const fakeCtx = {
  createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  putImageData: vi.fn(),
  createPattern: () => ({}),
  setTransform: vi.fn(),
  clearRect: vi.fn(),
  fillRect: vi.fn(),
  fillStyle: '',
};

let intersect: (visible: boolean) => void;
const observers = { disconnected: 0 };

beforeEach(() => {
  observers.disconnected = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    fakeCtx as unknown as CanvasRenderingContext2D,
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: IntersectionObserverCallback) {
        intersect = (visible) =>
          cb(
            [{ isIntersecting: visible } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
      }
      observe() {}
      disconnect() {
        observers.disconnected++;
      }
    },
  );
  vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setReduced(reduced: boolean) {
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: reduced,
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as MediaQueryList);
}

const renderGrain = () =>
  render(
    <MotionProvider>
      <FilmGrain />
    </MotionProvider>,
  );

describe('FilmGrain', () => {
  it('скрыт от скринридеров', () => {
    setReduced(true);
    const { container } = renderGrain();
    expect(container.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('при reduced motion рисует один кадр и не запускает цикл', () => {
    setReduced(true);
    const { container } = renderGrain();
    expect(fakeCtx.fillRect).toHaveBeenCalled();
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
    expect(container.querySelector('canvas')?.dataset.animating).toBe('false');
  });

  it('цикл идёт только пока блок на экране и останавливается при размонтировании', () => {
    setReduced(false);
    const { container, unmount } = renderGrain();
    const canvas = container.querySelector('canvas');
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();

    act(() => intersect(true));
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
    expect(canvas?.dataset.animating).toBe('true');

    act(() => intersect(false));
    expect(window.cancelAnimationFrame).toHaveBeenCalled();
    expect(canvas?.dataset.animating).toBe('false');

    unmount();
    expect(observers.disconnected).toBeGreaterThan(0);
  });
});
