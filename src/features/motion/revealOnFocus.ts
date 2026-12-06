import type Lenis from 'lenis';
import type { RefObject } from 'react';

/** Прокрутка к точке at (% прогресса) закреплённой сцены: сразу или плавно (Lenis). */
export function scrollToProgress(
  tl: gsap.core.Timeline,
  lenis: RefObject<Lenis | null>,
  at: number,
  immediate = true,
) {
  const st = tl.scrollTrigger;
  if (!st) return;
  const y = st.start + ((st.end - st.start) * at) / 100;
  if (lenis.current) lenis.current.scrollTo(y, { immediate });
  else window.scrollTo({ top: y, behavior: immediate ? 'auto' : 'smooth' });
}

/**
 * Ссылки в титрах сцены невидимы до её конца. Если на них попал фокус с клавиатуры,
 * прокручиваем к концу сцены (или к точке at, % прогресса), чтобы элемент в фокусе был виден.
 * Возвращает функцию снятия.
 */
export function revealOnFocus(
  target: Element | null,
  tl: gsap.core.Timeline,
  lenis: RefObject<Lenis | null>,
  at = 100,
): () => void {
  const reveal = () => scrollToProgress(tl, lenis, at);
  target?.addEventListener('focusin', reveal);
  return () => target?.removeEventListener('focusin', reveal);
}
