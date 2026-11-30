import type Lenis from 'lenis';
import type { RefObject } from 'react';
import { revealOnFocus } from '../../features/motion/revealOnFocus';
import { sceneTimeline, spanOn } from '../../features/motion/sceneTimeline';

export const DECISIVE_BATTLES_ID = 'decisive-battles';

/**
 * Кампании в хронологическом порядке по дате начала (решение владельца при закрытии Дня 2).
 * На экране только названия: даты не выводятся, пока не привязаны к источнику.
 */
export const CAMPAIGNS = [
  'Битва за Москву',
  'Битва за Мидуэй',
  'Сталинградская битва',
  'Курская битва',
  'Высадка в Нормандии',
] as const;

const SLIDE_START = 12;
const SLIDE_LENGTH = 16;

/** Метки: вход, по одной на кампанию, выход (раскадровка D2-00). */
export const DECISIVE_BATTLES_LABELS: Record<string, number> = {
  intro: 0,
  ...Object.fromEntries(CAMPAIGNS.map((_, i) => [`slide-${i}`, SLIDE_START + i * SLIDE_LENGTH])),
  exit: 92,
};

/**
 * Parallax: слой поднимается из смещения yPercent на место (0) к 90%, затем чуть уходит вверх.
 * Чем ближе слой, тем больше смещение. На мобильных часть слоёв скрыта в CSS (3 слоя вместо 7).
 */
const LAYERS: [part: string, offset: number][] = [
  ['ridge', 8],
  ['vehicles', 16],
  ['infantry', 24],
  ['foreground', 32],
];

/** Должна вызываться внутри gsap.context(scope). */
export function buildDecisiveBattles(scope: HTMLElement, lenis: RefObject<Lenis | null>) {
  const tl = sceneTimeline(
    DECISIVE_BATTLES_ID,
    scope,
    { desktop: 400, mobile: 240 },
    DECISIVE_BATTLES_LABELS,
  );
  const span = spanOn(tl);

  // Небо с самолётами медленно смещается; дым дрейфует и редеет к выходу
  span('sky', { xPercent: -6 }, { xPercent: 6 }, 0, 100);
  span('smoke', { xPercent: 0, opacity: 0.9 }, { xPercent: -12, opacity: 0.35 }, 0, 100);

  for (const [part, offset] of LAYERS) {
    span(part, { yPercent: offset }, { yPercent: 0 }, 0, 90);
    span(part, { yPercent: 0 }, { yPercent: -offset / 4 }, 90, 100, false); // выход: слои уходят вверх
  }

  // Вход: титр «Решающие сражения» уходит, когда начинается первая кампания
  span('title', { opacity: 1, y: 0 }, { opacity: 0, y: -24 }, 8, 12);

  // Кампании: плавная смена подписей (перекрёстное затухание)
  CAMPAIGNS.forEach((_, i) => {
    const start = SLIDE_START + i * SLIDE_LENGTH;
    span(`slide-${i}`, { opacity: 0, y: 24 }, { opacity: 1, y: 0 }, start, start + 3);
    if (i < CAMPAIGNS.length - 1) {
      span(
        `slide-${i}`,
        { opacity: 1, y: 0 },
        { opacity: 0, y: -24 },
        start + 13,
        start + 16,
        false,
      );
    }
  });

  // Дальние вспышки: редкие и тусклые, пик 0.25, без частого мигания
  [20, 52, 68].forEach((at, i) => {
    span('flash', { opacity: 0 }, { opacity: 0.25 }, at, at + 2, i === 0);
    span('flash', { opacity: 0.25 }, { opacity: 0 }, at + 2, at + 5, false);
  });

  // Выход: ссылка в зал «Война»
  span('cta', { opacity: 0, y: 16 }, { opacity: 1, y: 0 }, 92, 100);

  return revealOnFocus(scope.querySelector('[data-part="cta"]'), tl, lenis);
}
