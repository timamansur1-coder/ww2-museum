import { gsap } from 'gsap';
import type Lenis from 'lenis';
import type { RefObject } from 'react';

/** Метки мастер-таймлайна в процентах его длины (раскадровка D2-00, план 8.4). */
export const NUCLEAR_DROP_LABELS = {
  'plane-in': 0,
  drop: 25,
  flash: 45,
  cloud: 55,
  caption: 90,
} as const;

export const NUCLEAR_DROP_ID = 'nuclear-drop';
/** Пик вспышки: не «слепит» и не мигает (WCAG 2.3.1, CONTENT_GUIDE 6.2) */
export const FLASH_PEAK = 0.5;

const part = (name: string) => `[data-part="${name}"]`;

/**
 * Один мастер-таймлайн сцены = один ScrollTrigger (план, 4.6 п. 2).
 * Длина таймлайна — 100 единиц, позиции твинов — проценты прогресса сцены.
 * Только fromTo с явными начальными значениями; первый твин свойства рисует своё начало сразу,
 * следующие — immediateRender: false (4.6 п. 7–8). Анимируются только transform и opacity.
 * Должна вызываться внутри gsap.context(scope): строковые селекторы ищут только в своей сцене.
 */
export function buildNuclearDrop(scope: HTMLElement, lenis: RefObject<Lenis | null>) {
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      id: NUCLEAR_DROP_ID,
      trigger: scope,
      start: 'top top',
      end: () => `+=${window.innerWidth >= 900 ? 300 : 180}%`,
      pin: true,
      scrub: 1, // сглаживание: даже рывок колесом не даёт частого мигания вспышки
      invalidateOnRefresh: true,
    },
  });

  const span = (
    target: string,
    from: gsap.TweenVars,
    to: gsap.TweenVars,
    start: number,
    end: number,
    first = true,
  ) =>
    tl.fromTo(part(target), from, { ...to, duration: end - start, immediateRender: first }, start);

  for (const [label, at] of Object.entries(NUCLEAR_DROP_LABELS)) tl.addLabel(label, at);

  // 1. plane-in (0–25): чертёжная сетка и силуэт самолёта
  span('grid', { opacity: 0 }, { opacity: 1 }, 0, 15);
  span(
    'plane',
    { xPercent: -70, yPercent: 25, opacity: 0 },
    { xPercent: 0, yPercent: 0, opacity: 1 },
    0,
    25,
  );
  span('contrail', { scaleX: 0 }, { scaleX: 1 }, 2, 25); // след растёт за самолётом

  // 2. drop (25–45): самолёт уходит, объект падает по пунктиру, поднимается схема земли
  span(
    'plane',
    { xPercent: 0, yPercent: 0, opacity: 1 },
    { xPercent: 70, yPercent: -25, opacity: 0 },
    25,
    40,
    false,
  );
  span('ground', { yPercent: 45, opacity: 0 }, { yPercent: 0, opacity: 1 }, 25, 45);
  span('trajectory', { scaleY: 0, opacity: 1 }, { scaleY: 1, opacity: 1 }, 26, 45);
  span('object', { yPercent: 0, opacity: 0 }, { yPercent: 0, opacity: 1 }, 25, 27);
  span('object', { yPercent: 0, opacity: 1 }, { yPercent: 100, opacity: 1 }, 27, 45, false);

  // 3. flash (45–55): одна вспышка с ограниченным пиком; траектория и объект гаснут
  span('flash', { opacity: 0 }, { opacity: FLASH_PEAK }, 45, 49);
  span('flash', { opacity: FLASH_PEAK }, { opacity: 0 }, 49, 55, false);
  span('object', { opacity: 1 }, { opacity: 0 }, 45, 46, false);
  span('trajectory', { opacity: 1 }, { opacity: 0 }, 45, 48, false);

  // 4. cloud (55–90): слои облака растут с разной скоростью, расходится кольцо ударной волны
  const layers = scope.querySelectorAll('[data-part^="cloud-"]').length;
  for (let i = 0; i < layers; i++) {
    span(
      `cloud-${i}`,
      { scale: 0.15, yPercent: 40, opacity: 0 },
      { scale: 1, yPercent: 0, opacity: 1 },
      55 + i * 3,
      78 + i * 3,
    );
  }
  span('ring', { scale: 0.05, opacity: 0 }, { scale: 0.2, opacity: 0.9 }, 55, 58);
  span('ring', { scale: 0.2, opacity: 0.9 }, { scale: 1, opacity: 0.35 }, 58, 80, false);

  // 5. caption (90–100): затемнение и титр
  span('dim', { opacity: 0 }, { opacity: 0.6 }, 90, 95);
  span('caption', { opacity: 0, y: 24 }, { opacity: 1, y: 0 }, 92, 100);

  // Кнопка титра невидима до конца сцены: при фокусе с клавиатуры прокручиваем к титру
  const caption = scope.querySelector(part('caption'));
  const showCaption = () => {
    const end = tl.scrollTrigger?.end;
    if (end === undefined) return;
    if (lenis.current) lenis.current.scrollTo(end, { immediate: true });
    else window.scrollTo(0, end);
  };
  caption?.addEventListener('focusin', showCaption);
  return () => caption?.removeEventListener('focusin', showCaption);
}
