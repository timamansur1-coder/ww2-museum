import { act, fireEvent, render as rtlRender, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Source } from '../../types/history';
import { Chapter } from './Chapter';
import { ChapterNav } from './ChapterNav';
import { FactBox } from './FactBox';
import { Quote } from './Quote';
import { toRoman } from './roman';
import { TimelineMini } from './TimelineMini';

// SourceRef — внутренняя ссылка (Link), ей нужен роутер
const render = (ui: ReactElement) => rtlRender(ui, { wrapper: MemoryRouter });

// Служебные записи: не исторические источники и не исторический текст.
const source: Source = {
  id: 'test-src',
  title: 'Тестовый документ',
  publisher: 'Тестовый архив',
  kind: 'archive',
  accessedAt: '2026-11-30',
};
const second: Source = { ...source, id: 'test-src-2', title: 'Второй документ' };

describe('toRoman и Chapter', () => {
  it('переводит номера глав в римские цифры', () => {
    expect([1, 4, 7, 9, 14, 40, 1945].map(toRoman)).toEqual([
      'I',
      'IV',
      'VII',
      'IX',
      'XIV',
      'XL',
      'MCMXLV',
    ]);
    expect(toRoman(0)).toBe('0');
  });

  it('Chapter — секция с якорем, подписанная заголовком h2 с номером', () => {
    render(
      <Chapter id="ch-2" number={2} title="Заголовок главы">
        <p>Текст</p>
      </Chapter>,
    );
    const section = screen.getByRole('region', { name: 'II. Заголовок главы' });
    expect(section.id).toBe('ch-2');
    expect(within(section).getByRole('heading', { level: 2 })).toBeTruthy();
  });
});

describe('FactBox', () => {
  it('без note: подписанная врезка с цифрой и источником, без блока расхождений', () => {
    render(
      <FactBox label="Подпись" figure="10–20" sources={[source]}>
        <p>Текст факта</p>
      </FactBox>,
    );
    const box = screen.getByRole('complementary', { name: 'Подпись' });
    expect(within(box).getByText('10–20')).toBeTruthy();
    expect(within(box).getByText('Тестовый архив. Тестовый документ').tagName).toBe('CITE');
    expect(within(box).queryByText(/Расхождения/)).toBeNull();
  });

  it('с note и несколькими источниками: показывает расхождения и все источники', () => {
    render(
      <FactBox label="Подпись" sources={[source, second]} note="Оценки различаются">
        <p>Текст факта</p>
      </FactBox>,
    );
    const box = screen.getByRole('complementary', { name: 'Подпись' });
    expect(within(box).getByText(/Расхождения в источниках/)).toBeTruthy();
    expect(within(box).getByText(/Оценки различаются/)).toBeTruthy();
    expect(within(box).getAllByRole('listitem')).toHaveLength(2);
  });
});

describe('Quote', () => {
  it('blockquote с атрибутом cite и подписью с автором и источником', () => {
    const { container } = render(
      <Quote author="Автор" context="контекст" source={{ ...source, url: 'https://example.org' }}>
        Текст цитаты
      </Quote>,
    );
    expect(container.querySelector('blockquote')?.getAttribute('cite')).toBe('https://example.org');
    const caption = container.querySelector('figcaption');
    expect(caption?.textContent).toContain('— Автор, контекст');
    expect(within(caption as HTMLElement).getByRole('link')).toBeTruthy();
  });
});

describe('TimelineMini', () => {
  it('упорядоченный список с машиночитаемыми датами', () => {
    render(
      <TimelineMini
        label="Хронология"
        items={[
          { id: 'a', dateTime: '1900-01-01', dateLabel: '1 января 1900', title: 'Первое', source },
          { id: 'b', dateTime: '1900-02', dateLabel: 'февраль 1900', title: 'Второе', source },
        ]}
      />,
    );
    const list = screen.getByRole('list', { name: 'Хронология' });
    expect(list.tagName).toBe('OL');
    expect(within(list).getByText('1 января 1900').getAttribute('datetime')).toBe('1900-01-01');
  });
});

describe('ChapterNav', () => {
  let intersect: (id: string) => void;
  let disconnected = 0;

  beforeEach(() => {
    disconnected = 0;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: IntersectionObserverCallback) {
          intersect = (id) =>
            cb(
              [
                {
                  isIntersecting: true,
                  target: document.getElementById(id),
                } as unknown as IntersectionObserverEntry,
              ],
              this as unknown as IntersectionObserver,
            );
        }
        observe() {}
        disconnect() {
          disconnected++;
        }
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  const chapters = [
    { id: 'one', title: 'Первая' },
    { id: 'two', title: 'Вторая' },
  ];

  function renderNav() {
    return render(
      <>
        <ChapterNav chapters={chapters} label="Главы зала" />
        <section id="one" />
        <section id="two" />
      </>,
    );
  }

  it('навигация с ARIA-именем, якорями и первой активной главой', () => {
    renderNav();
    const nav = screen.getByRole('navigation', { name: 'Главы зала' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['#one', '#two']);
    expect(links[0]?.getAttribute('aria-current')).toBe('location');
    expect(links[1]?.hasAttribute('aria-current')).toBe(false);
  });

  it('переключает активный пункт по IntersectionObserver и по клику', () => {
    const { unmount } = renderNav();
    const link = (name: RegExp) => screen.getByRole('link', { name });

    act(() => intersect('two'));
    expect(link(/Вторая/).getAttribute('aria-current')).toBe('location');
    expect(link(/Первая/).hasAttribute('aria-current')).toBe(false);

    fireEvent.click(link(/Первая/));
    expect(link(/Первая/).getAttribute('aria-current')).toBe('location');

    unmount();
    expect(disconnected).toBeGreaterThan(0);
  });
});
