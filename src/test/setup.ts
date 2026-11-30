import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(cleanup);

// В jsdom нет matchMedia. По умолчанию — «предпочтений нет»; тесты могут переопределить через vi.stubGlobal.
if (typeof window.matchMedia !== 'function') {
  window.matchMedia = vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

// В jsdom нет ResizeObserver, а он нужен Lenis. Заглушка без поведения: размеры в jsdom всё равно нулевые.
if (typeof globalThis.ResizeObserver !== 'function') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// jsdom не умеет Canvas и пишет «Not implemented» в консоль. Без контекста FilmGrain просто не рисует.
HTMLCanvasElement.prototype.getContext = () => null;

// В jsdom нет IntersectionObserver (нужен ChapterNav). Заглушка без срабатываний; тесты,
// которым важны пересечения, подменяют его через vi.stubGlobal.
if (typeof globalThis.IntersectionObserver !== 'function') {
  globalThis.IntersectionObserver = class {
    readonly root = null;
    readonly rootMargin = '';
    readonly scrollMargin = '';
    readonly thresholds = [];
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
}

// jsdom не умеет прокрутку и пишет «Not implemented»; её вызывает пин ScrollTrigger в сценах.
window.scrollTo = () => {};
