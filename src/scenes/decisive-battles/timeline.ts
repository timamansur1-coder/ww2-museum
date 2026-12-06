import type Lenis from 'lenis';
import type { RefObject } from 'react';
import { revealOnFocus, scrollToProgress } from '../../features/motion/revealOnFocus';
import { sceneTimeline, spanOn } from '../../features/motion/sceneTimeline';

export const DECISIVE_BATTLES_ID = 'decisive-battles';

/**
 * Кампании в хронологическом порядке по дате начала (решение владельца при закрытии Дня 2).
 * Даты и тезис берутся из события реестра (eventId) — только опубликованного (verified).
 * id — якорь в главе зала «Война»: /war#campaign-<id>; short — подпись кнопки переключателя.
 */
export const CAMPAIGNS = [
  { id: 'moscow', name: 'Битва за Москву', short: 'Москва', eventId: 'battle-of-moscow' },
  { id: 'midway', name: 'Битва за Мидуэй', short: 'Мидуэй', eventId: 'battle-of-midway' },
  {
    id: 'stalingrad',
    name: 'Сталинградская битва',
    short: 'Сталинград',
    eventId: 'battle-of-stalingrad',
  },
  { id: 'kursk', name: 'Курская битва', short: 'Курск', eventId: 'battle-of-kursk' },
  { id: 'normandy', name: 'Высадка в Нормандии', short: 'Нормандия', eventId: 'normandy-landings' },
] as const;

export const SLIDE_START = 12;
export const SLIDE_LENGTH = 16;

/** Активная кампания при прогрессе p (0…1): -1 до первой, дальше — по окнам слайдов. */
export function activeCampaign(p: number): number {
  const at = p * 100;
  if (at < SLIDE_START) return -1;
  return Math.min(CAMPAIGNS.length - 1, Math.floor((at - SLIDE_START) / SLIDE_LENGTH));
}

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

  // Кампании: плавная смена подписей и графики (у каждой кампании своя группа art-i во всех слоях)
  const cleanups: (() => void)[] = [];
  CAMPAIGNS.forEach((_, i) => {
    const start = SLIDE_START + i * SLIDE_LENGTH;
    span(`slide-${i}`, { opacity: 0, y: 24 }, { opacity: 1, y: 0 }, start, start + 3);
    // Переключатель: отметка под кнопкой кампании видна, пока идёт её окно
    span(`mark-${i}`, { scaleX: 0 }, { scaleX: 1 }, start, start + 3);
    if (i < CAMPAIGNS.length - 1)
      span(`mark-${i}`, { scaleX: 1 }, { scaleX: 0 }, start + 13, start + 16, false);
    const jump = scope.querySelector(`[data-campaign="${i}"]`);
    const go = () => scrollToProgress(tl, lenis, start + 8, false);
    jump?.addEventListener('click', go);
    cleanups.push(() => jump?.removeEventListener('click', go));
    if (i > 0) span(`art-${i}`, { opacity: 0 }, { opacity: 1 }, start, start + 3);
    if (i < CAMPAIGNS.length - 1) {
      // Первый твин art-0 — затухание: он же рисует её видимой с начала сцены
      span(`art-${i}`, { opacity: 1 }, { opacity: 0 }, start + 13, start + 16, i === 0);
    }
    // Ссылка в главу зала: фокус с клавиатуры прокручивает к середине окна этой кампании
    cleanups.push(
      revealOnFocus(scope.querySelector(`[data-part="slide-${i}"] a`), tl, lenis, start + 8),
    );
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

  // Состояние для скринридеров: aria-pressed на кнопках и объявление при смене кампании
  const buttons = [...scope.querySelectorAll('[data-campaign]')];
  const live = scope.querySelector('[data-live]');
  let shown = -1;
  tl.eventCallback('onUpdate', () => {
    const now = activeCampaign(tl.progress());
    if (now === shown) return;
    shown = now;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === now)));
    const c = CAMPAIGNS[now];
    if (live && c) live.textContent = `Кампания ${now + 1} из ${CAMPAIGNS.length}: ${c.name}`;
  });

  // Выход: ссылка в зал «Война»; переключатель гаснет — иначе он уезжает вместе с секцией
  // поверх начала следующей сцены
  span('cta', { opacity: 0, y: 16 }, { opacity: 1, y: 0 }, 92, 100);
  span('switcher', { opacity: 1 }, { opacity: 0 }, 92, 96);
  // Погасший переключатель получил фокус с клавиатуры — вернуться к окну, где он виден
  const switcher = scope.querySelector('[data-part="switcher"]');
  const showSwitcher = () => {
    if (tl.progress() > 0.92) scrollToProgress(tl, lenis, 88);
  };
  switcher?.addEventListener('focusin', showSwitcher);
  cleanups.push(() => switcher?.removeEventListener('focusin', showSwitcher));

  cleanups.push(revealOnFocus(scope.querySelector('[data-part="cta"]'), tl, lenis));
  return () => cleanups.forEach((off) => off());
}
