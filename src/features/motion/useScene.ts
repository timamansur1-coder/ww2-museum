import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffectEvent, useLayoutEffect, type RefObject } from 'react';
import { useMotion } from './MotionProvider';
import { getRefreshPriority, getScenes, registerScene } from './sceneRegistry';

gsap.registerPlugin(ScrollTrigger); // повторная регистрация безопасна; хук не зависит от порядка импортов

export const REFRESH_DEBOUNCE_MS = 100;

let refreshTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Один общий ScrollTrigger.refresh() после того, как сцены перестали монтироваться (план, 4.6 п. 4, 10).
 * Перед ним каждому триггеру внутри сцены выставляется refreshPriority по её месту на странице.
 */
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = undefined;
    const triggers = ScrollTrigger.getAll();
    for (const scene of getScenes()) {
      const priority = getRefreshPriority(scene.id);
      for (const st of triggers) {
        if (st.trigger && scene.element.contains(st.trigger)) st.vars.refreshPriority = priority;
      }
    }
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  }, REFRESH_DEBOUNCE_MS);
}

interface SceneOptions {
  /** Явный порядок сцены, если её позиция в DOM не совпадает с задуманной */
  order?: number;
}

/**
 * Единственный способ создать scroll-сцену (план, 4.5).
 * build выполняется внутри gsap.context(scope): селекторы видят только свою сцену,
 * а при размонтировании всё созданное (таймлайн, ScrollTrigger, пин) откатывается через revert().
 * При reduced motion build не вызывается — сцена сама показывает статичный кадр.
 */
export function useScene(
  id: string,
  scope: RefObject<HTMLElement | null>,
  build: (self: gsap.Context) => void,
  { order }: SceneOptions = {},
): void {
  const { reduced } = useMotion();
  // Свежая build без пересоздания сцены на каждый рендер
  const runBuild = useEffectEvent((self: gsap.Context) => build(self));

  useLayoutEffect(() => {
    const element = scope.current;
    if (reduced || !element) return;

    const unregister = registerScene(
      order === undefined ? { id, element } : { id, element, order },
    );
    const ctx = gsap.context(() => {}, element);
    try {
      ctx.add(() => runBuild(ctx));
    } catch (error) {
      // Откатываем то, что build успела создать, и отдаём ошибку в SceneBoundary
      ctx.revert();
      unregister();
      throw error;
    }
    scheduleRefresh();

    // StrictMode монтирует эффект дважды: очистка полностью откатывает всё созданное выше
    return () => {
      ctx.revert();
      unregister();
      scheduleRefresh();
    };
  }, [id, scope, reduced, order]);
}
