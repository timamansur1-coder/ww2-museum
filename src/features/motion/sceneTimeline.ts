import { gsap } from 'gsap';

/**
 * Твин сцены на отрезке [start, end] таймлайна длиной 100 единиц (= % прогресса сцены).
 * Правила 4.6 п. 7–8: только fromTo с явными начальными значениями; первый твин свойства
 * рисует начало сразу (first = true), следующие — immediateRender: false.
 * Цель — значение data-part внутри сцены (селектор ограничен scope gsap.context).
 */
export function spanOn(tl: gsap.core.Timeline) {
  return (
    part: string,
    from: gsap.TweenVars,
    to: gsap.TweenVars,
    start: number,
    end: number,
    first = true,
  ) =>
    tl.fromTo(
      `[data-part="${part}"]`,
      from,
      { ...to, duration: end - start, immediateRender: first },
      start,
    );
}

/** Мастер-таймлайн сцены: один ScrollTrigger с пином и scrub: 1 (план, 4.6 п. 2–5). */
export function sceneTimeline(
  id: string,
  trigger: HTMLElement,
  lengthPercent: { desktop: number; mobile: number },
  labels: Record<string, number>,
) {
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      id,
      trigger,
      start: 'top top',
      end: () => `+=${window.innerWidth >= 900 ? lengthPercent.desktop : lengthPercent.mobile}%`,
      pin: true,
      scrub: 1, // сглаживание: рывок колесом не даёт резких скачков и частого мигания
      invalidateOnRefresh: true,
    },
  });
  for (const [label, at] of Object.entries(labels)) tl.addLabel(label, at);
  return tl;
}
