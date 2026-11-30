import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Source } from '../../types/history';
import { MotionProvider } from '../motion/MotionProvider';
import { filterSources, readArchiveParams, typeOf, useArchiveState } from './archiveState';
import { DocumentViewer } from './DocumentViewer';

// Тестовые заглушки: не исторические источники
const src = (id: string, kind: Source['kind'], extra: Partial<Source> = {}): Source => ({
  id,
  title: `Тестовый документ ${id}`,
  publisher: 'Тестовый архив',
  kind,
  accessedAt: '2026-11-30',
  ...extra,
});

const SOURCES = [
  src('a', 'archive', { reference: 'Ф. 1, Оп. 2, Д. 3' }),
  src('b', 'document'),
  src('c', 'book', { publisher: 'Тестовое издательство' }),
  src('d', 'memoir'),
  src('e', 'official-report'),
  src('f', 'museum'),
];

const ids = (list: readonly Source[]) => list.map((s) => s.id);

describe('фильтр и поиск источников', () => {
  it('typeOf группирует kind по типам фильтра', () => {
    expect(['archive', 'document'].map((k) => typeOf(k as Source['kind']))).toEqual([
      'archival',
      'archival',
    ]);
    expect(typeOf('database')).toBe('scholarly');
    expect(typeOf('memoir')).toBe('memoir');
    expect(typeOf('official-report')).toBe('official');
    expect(typeOf('encyclopedia')).toBe('reference');
  });

  it('по типу', () => {
    expect(ids(filterSources(SOURCES, { type: 'archival', q: '' }))).toEqual(['a', 'b']);
    expect(ids(filterSources(SOURCES, { type: 'official', q: '' }))).toEqual(['e']);
    expect(filterSources(SOURCES, { type: null, q: '' })).toHaveLength(SOURCES.length);
  });

  it('поиск без учёта регистра по названию, издателю и шифру; пробелы по краям не мешают', () => {
    expect(ids(filterSources(SOURCES, { type: null, q: '  ДОКУМЕНТ D ' }))).toEqual(['d']);
    expect(ids(filterSources(SOURCES, { type: null, q: 'издательство' }))).toEqual(['c']);
    expect(ids(filterSources(SOURCES, { type: null, q: 'оп. 2' }))).toEqual(['a']);
    expect(filterSources(SOURCES, { type: 'memoir', q: 'издательство' })).toEqual([]);
  });

  it('URL: неизвестный тип и источник игнорируются', () => {
    const read = (q: string) => readArchiveParams(new URLSearchParams(q), SOURCES);
    expect(read('type=memoir&q=x&source=d')).toEqual({ type: 'memoir', q: 'x', sourceId: 'd' });
    expect(read('type=poetry&source=zzz')).toEqual({ type: null, q: '', sourceId: null });
  });

  it('useArchiveState пишет ?type=&q=&source= и удаляет пустые', () => {
    const { result } = renderHook(() => ({ a: useArchiveState(SOURCES), loc: useLocation() }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={['/archive']}>{children}</MemoryRouter>
      ),
    });
    act(() => result.current.a.setType('scholarly'));
    act(() => result.current.a.setQuery('тест'));
    act(() => result.current.a.openSource('c'));
    expect(result.current.loc.search).toBe('?type=scholarly&q=%D1%82%D0%B5%D1%81%D1%82&source=c');
    expect(result.current.a.open?.id).toBe('c');
    act(() => result.current.a.close());
    act(() => result.current.a.setQuery(''));
    expect(result.current.loc.search).toBe('?type=scholarly');
  });
});

/** Кнопка-открыватель и просмотрщик, как на странице архива. */
function Harness({ source }: { source: Source }) {
  const [open, setOpen] = useState(false);
  return (
    <MotionProvider>
      <button type="button" onClick={() => setOpen(true)}>
        Открыть
      </button>
      {open && <DocumentViewer source={source} onClose={() => setOpen(false)} />}
    </MotionProvider>
  );
}

const locked = () => document.documentElement.style.overflow === 'hidden';

function openViewer(source: Source = SOURCES[0] as Source) {
  render(<Harness source={source} />);
  const opener = screen.getByRole('button', { name: 'Открыть' });
  opener.focus();
  fireEvent.click(opener);
  return { opener, dialog: screen.getByRole('dialog') };
}

describe('DocumentViewer', () => {
  it('диалог с aria-modal и заголовком; метаданные, шифр и «не указана» для лицензии', () => {
    const { dialog } = openViewer();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Тестовый документ a' })).toBe(dialog);
    expect(dialog.textContent).toContain('Ф. 1, Оп. 2, Д. 3');
    expect(dialog.textContent).toContain('Не указана');
    expect(dialog.textContent).toContain('30 ноября 2026');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('ссылка на первоисточник — в новой вкладке с noopener', () => {
    openViewer(src('u', 'archive', { url: 'https://example.org/doc', license: 'CC BY 4.0' }));
    const link = screen.getByRole('link', { name: /Открыть первоисточник/ });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(screen.getByRole('dialog').textContent).toContain('CC BY 4.0');
  });

  it('lockScroll при открытии, снятие при закрытии; фокус возвращается на открывший элемент', () => {
    const { opener } = openViewer();
    expect(locked()).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Закрыть' }));
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(locked()).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('Tab и Shift+Tab не выпускают фокус из окна', () => {
    const { dialog } = openViewer(src('u', 'archive', { url: 'https://example.org/doc' }));
    const close = screen.getByRole('button', { name: 'Закрыть' });
    const link = screen.getByRole('link');
    link.focus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(link);
  });

  it('Escape закрывает и возвращает фокус', () => {
    const { dialog, opener } = openViewer();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(locked()).toBe(false);
  });

  it('клик по фону закрывает, клик внутри окна — нет', () => {
    const { dialog } = openViewer();
    fireEvent.click(dialog);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByTestId('viewer-overlay'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
