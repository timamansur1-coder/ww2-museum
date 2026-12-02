import type Lenis from 'lenis';
import type { RefObject } from 'react';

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
  const reveal = () => {
    const st = tl.scrollTrigger;
    if (!st) return;
    const end = st.start + ((st.end - st.start) * at) / 100;
    if (lenis.current) lenis.current.scrollTo(end, { immediate: true });
    else window.scrollTo(0, end);
  };
  target?.addEventListener('focusin', reveal);
  return () => target?.removeEventListener('focusin', reveal);
}
