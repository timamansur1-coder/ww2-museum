import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';

gsap.registerPlugin(ScrollTrigger);
// Мобильная адресная строка меняет высоту окна — без этого пины «прыгают» (план, 4.6 п. 11)
ScrollTrigger.config({ ignoreMobileResize: true });

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(REDUCED_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

const getReduced = () => window.matchMedia(REDUCED_QUERY).matches;

interface MotionContextValue {
  /** Пользователь просит уменьшить движение: сцены должны показывать статичные кадры. */
  reduced: boolean;
  /** Текущий Lenis (null при reduced motion). Ref, а не state: читается в обработчиках, без лишних рендеров. */
  lenis: RefObject<Lenis | null>;
}

const MotionContext = createContext<MotionContextValue | null>(null);

export function MotionProvider({ children }: { children: ReactNode }) {
  const reduced = useSyncExternalStore(subscribe, getReduced, () => false);
  const lenis = useRef<Lenis | null>(null);

  useEffect(() => {
    if (reduced) return;

    // Один источник скролла: Lenis → ScrollTrigger, время — от gsap.ticker (план, раздел 4.5–4.6).
    const instance = new Lenis({ autoRaf: false });
    const offScroll = instance.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    lenis.current = instance;

    // StrictMode вызывает эффект дважды: очистка обязана полностью откатить всё созданное выше.
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33); // значения GSAP по умолчанию
      offScroll();
      instance.destroy();
      lenis.current = null;
    };
  }, [reduced]);

  const value = useMemo(() => ({ reduced, lenis }), [reduced]);
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useMotion(): MotionContextValue {
  const ctx = useContext(MotionContext);
  if (!ctx) throw new Error('useMotion должен вызываться внутри <MotionProvider>');
  return ctx;
}
