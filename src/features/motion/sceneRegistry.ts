// Реестр scroll-сцен страницы (план, 4.6 п. 4): порядок сцен → refreshPriority их пинов.
// Порядок берётся из DOM, а не из порядка регистрации: useLayoutEffect в React
// срабатывает от дочерних к родительским, и порядок вызова хуков не совпадает с порядком на странице.

export interface SceneEntry {
  id: string;
  /** Корневой контейнер сцены (scope её gsap.context) */
  element: HTMLElement;
  /** Явный порядок; нужен, только если позиция в DOM не отражает задуманный порядок */
  order?: number;
}

const scenes = new Map<string, SceneEntry>();

// shortcut: при смеси сцен с order и без него сравнение нетранзитивно; если понадобится смесь — сортировать по order, затем по DOM.
function compare(a: SceneEntry, b: SceneEntry): number {
  if (a.order !== undefined && b.order !== undefined) return a.order - b.order;
  if (a.element === b.element) return 0;
  return a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/** Регистрирует сцену; возвращает функцию снятия с учёта. */
export function registerScene(entry: SceneEntry): () => void {
  if (import.meta.env.DEV && scenes.has(entry.id)) {
    console.warn(`sceneRegistry: сцена «${entry.id}» уже зарегистрирована`);
  }
  scenes.set(entry.id, entry);
  return () => {
    // Снимаем только свою запись: повторная регистрация с тем же id не должна теряться
    if (scenes.get(entry.id) === entry) scenes.delete(entry.id);
  };
}

/** Сцены в порядке на странице (сверху вниз). */
export function getScenes(): SceneEntry[] {
  return [...scenes.values()].sort(compare);
}

/**
 * refreshPriority для ScrollTrigger: чем выше сцена на странице, тем больше число,
 * тем раньше пересчитывается её пин (ScrollTrigger сортирует по убыванию). 0 — сцены нет.
 */
export function getRefreshPriority(id: string): number {
  const ordered = getScenes();
  const index = ordered.findIndex((s) => s.id === id);
  return index === -1 ? 0 : ordered.length - index;
}
