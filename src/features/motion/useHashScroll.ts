import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useMotion } from './MotionProvider';

/**
 * Переход по ссылке с якорем из другой страницы (/war#campaign-…, /archive#source-…):
 * react-router сам к якорю не прокручивает. Отступ — под фиксированную шапку.
 */
export function useHashScroll() {
  const { hash } = useLocation();
  const { lenis, reduced } = useMotion();
  useEffect(() => {
    const el = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (!el) return;
    if (lenis.current) {
      // Высота страницы у Lenis устаревает после ленивой загрузки зала: без resize цель обрезается до 0
      lenis.current.resize();
      lenis.current.scrollTo(el, { offset: -96, immediate: reduced });
    } else el.scrollIntoView({ block: 'start' });
  }, [hash, lenis, reduced]);
  return hash;
}
