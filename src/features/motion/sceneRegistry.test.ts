import { afterEach, describe, expect, it } from 'vitest';
import { getRefreshPriority, getScenes, registerScene } from './sceneRegistry';

const cleanups: (() => void)[] = [];

function scene(id: string, element: HTMLElement, order?: number) {
  cleanups.push(registerScene(order === undefined ? { id, element } : { id, element, order }));
}

function block(parent: HTMLElement = document.body) {
  const el = document.createElement('section');
  parent.append(el);
  return el;
}

afterEach(() => {
  cleanups.splice(0).forEach((off) => off());
  document.body.innerHTML = '';
});

describe('sceneRegistry', () => {
  it('порядок и refreshPriority — по DOM, а не по порядку регистрации', () => {
    const [a, b, c] = [block(), block(), block()];
    // Регистрируем снизу вверх, как это делает useLayoutEffect
    scene('c', c);
    scene('b', b);
    scene('a', a);

    expect(getScenes().map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect([getRefreshPriority('a'), getRefreshPriority('b'), getRefreshPriority('c')]).toEqual([
      3, 2, 1,
    ]);
  });

  it('вложенный контейнер считается ниже родителя', () => {
    const outer = block();
    const inner = block(outer);
    scene('inner', inner);
    scene('outer', outer);
    expect(getScenes().map((s) => s.id)).toEqual(['outer', 'inner']);
  });

  it('явный order важнее позиции в DOM', () => {
    const [a, b] = [block(), block()];
    scene('a', a, 2);
    scene('b', b, 1);
    expect(getScenes().map((s) => s.id)).toEqual(['b', 'a']);
    expect(getRefreshPriority('b')).toBeGreaterThan(getRefreshPriority('a'));
  });

  it('снятие с учёта: приоритеты пересчитываются, неизвестная сцена — 0', () => {
    const [a, b] = [block(), block()];
    const offA = registerScene({ id: 'a', element: a });
    scene('b', b);
    expect(getRefreshPriority('b')).toBe(1);

    offA();
    expect(getScenes().map((s) => s.id)).toEqual(['b']);
    expect(getRefreshPriority('b')).toBe(1);
    expect(getRefreshPriority('a')).toBe(0);
  });

  it('старая функция снятия не удаляет новую запись с тем же id (StrictMode)', () => {
    const el = block();
    const first = registerScene({ id: 'x', element: el });
    first();
    scene('x', el);
    first();
    expect(getScenes().map((s) => s.id)).toEqual(['x']);
  });
});
