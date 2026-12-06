import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useMotion } from './MotionProvider';

/**
 * Переход по ссылке с якорем из другой страницы (/war#campaign-…, #source-… из SourceRef):
 * react-router сам к якорю не прокручивает. Отступ — под фиксированную шапку.
 * prefix — прокручивать только к своим якорям (блок источников не трогает якоря глав зала).
 */
export function useHashScroll(prefix = '#') {
  const { hash } = useLocation();
  const { lenis, reduced } = useMotion();
  useEffect(() => {
    const el =
      hash.length > 1 && hash.startsWith(prefix)
        ? document.getElementById(decodeURIComponent(hash.slice(1)))
        : null;
    if (!el) return;
    if (lenis.current) {
      // Высота страницы у Lenis устаревает после ленивой загрузки зала: без resize цель обрезается до 0
      lenis.current.resize();
      lenis.current.scrollTo(el, { offset: -96, immediate: reduced });
    } else el.scrollIntoView({ block: 'start' });
  }, [hash, prefix, lenis, reduced]);
  return hash;
}
