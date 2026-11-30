import { render as rtlRender, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Source } from '../../types/history';
import { HeroCard } from './HeroCard';
import { NameWall } from './NameWall';

// SourceRef — внутренняя ссылка (Link), ей нужен роутер
const render = (ui: ReactElement) => rtlRender(ui, { wrapper: MemoryRouter });

// Служебные записи: не исторические источники и не реальные люди.
const source: Source = {
  id: 'test-src',
  title: 'Тестовый документ',
  publisher: 'Тестовый архив',
  kind: 'archive',
  accessedAt: '2026-11-30',
};

describe('HeroCard', () => {
  it('с фото: статья с именем h3, изображением, наградами и источником', () => {
    render(
      <HeroCard
        name="Тестовое Имя"
        years="1900–1999"
        awards={['Награда 1', 'Награда 2']}
        photo={{ src: '/x.webp', alt: 'Портрет', width: 300, height: 400 }}
        source={source}
      >
        <p>Биография</p>
      </HeroCard>,
    );
    const card = screen.getByRole('article', { name: 'Тестовое Имя' });
    expect(within(card).getByRole('heading', { level: 3 })).toBeTruthy();
    expect(within(card).getByRole('img', { name: 'Портрет' })).toBeTruthy();
    expect(within(card).getAllByRole('listitem')).toHaveLength(2);
    expect(within(card).getByRole('list', { name: 'Награды' })).toBeTruthy();
    expect(within(card).getByText('Тестовый архив. Тестовый документ')).toBeTruthy();
  });

  it('без фото: плейсхолдер скрыт от скринридеров, изображения нет, без наград — без списка', () => {
    const { container } = render(
      <HeroCard name="Тестовое Имя" years="1900–1999" source={source}>
        <p>Биография</p>
      </HeroCard>,
    );
    const card = screen.getByRole('article', { name: 'Тестовое Имя' });
    expect(within(card).queryByRole('img')).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('Без фотографии');
    expect(within(card).queryByRole('list')).toBeNull();
  });
});

describe('NameWall', () => {
  it('семантический список имён с годами и источником', () => {
    render(
      <NameWall
        label="Имена"
        names={[
          { id: '1', name: 'Имя Первое', years: '1900–1942' },
          { id: '2', name: 'Имя Второе' },
        ]}
        source={source}
      />,
    );
    const list = screen.getByRole('list', { name: 'Имена' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('1900–1942');
    expect(screen.getByText('Тестовый архив. Тестовый документ')).toBeTruthy();
  });

  it('пустой список — пояснение вместо пустого места', () => {
    render(<NameWall label="Имена" names={[]} />);
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByText(/Имена пока не внесены/)).toBeTruthy();
    expect(screen.queryByText(/Источник/)).toBeNull();
  });
});
