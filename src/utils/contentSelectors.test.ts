import { describe, expect, it } from 'vitest';
import type { Source } from '../types/history';
import { sourceTracker } from './contentSelectors';

const s = (id: string): Source => ({
  id,
  title: id,
  publisher: 'p',
  kind: 'museum',
  accessedAt: '2026-12-02',
});

describe('sourceTracker', () => {
  it('запоминает показанные источники без повторов и в порядке реестра; пропажа — ошибка', () => {
    const { src, used } = sourceTracker([s('a'), s('b'), s('c')]);
    expect(src('c').id).toBe('c');
    src('a');
    src('c');
    expect(used().map((x) => x.id)).toEqual(['a', 'c']);
    expect(() => src('nope')).toThrow('Нет источника nope');
  });
});
