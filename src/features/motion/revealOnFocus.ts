import type Lenis from 'lenis';
import type { RefObject } from 'react';

/**
 * Ссылки в титрах сцены невидимы до её конца. Если на них попал фокус с клавиатуры,
 * прокручиваем к концу сцены, чтобы элемент в фокусе был виден. Возвращает функцию снятия.
 */
export function revealOnFocus(
  target: Element | null,
  tl: gsap.core.Timeline,
  lenis: RefObject<Lenis | null>,
): () => void {
  const reveal = () => {
    const end = tl.scrollTrigger?.end;
    if (end === undefined) return;
    if (lenis.current) lenis.current.scrollTo(end, { immediate: true });
    else window.scrollTo(0, end);
  };
  target?.addEventListener('focusin', reveal);
  return () => target?.removeEventListener('focusin', reveal);
}
