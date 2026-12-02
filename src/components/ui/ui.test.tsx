import { fireEvent, render as rtlRender, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { renderWithRouter } from '../../test/renderWithRouter';
import type { Source } from '../../types/history';
import { Button } from './Button';
import { Figure } from './Figure';
import { SourceRef } from './SourceRef';

// SourceRef — внутренняя ссылка (Link), ей нужен роутер
const render = (ui: ReactElement) => rtlRender(ui, { wrapper: MemoryRouter });

// Служебная запись: не исторический источник.
const source: Source = {
  id: 'test-src',
  title: 'Тестовый документ',
  publisher: 'Тестовый архив',
  kind: 'archive',
  accessedAt: '2026-11-30',
};

describe('Button', () => {
  it('без to — <button type="button">, по умолчанию primary', () => {
    render(<Button>Действие</Button>);
    const btn = screen.getByRole('button', { name: 'Действие' });
    expect(btn.getAttribute('type')).toBe('button');
    expect(btn.className).toMatch(/primary/);
  });

  it('с to — ссылка роутера с вариантом', () => {
    renderWithRouter(
      '/',
      <Button to="/map" variant="secondary">
        К карте
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'К карте' });
    expect(link.getAttribute('href')).toBe('/map');
    expect(link.className).toMatch(/secondary/);
  });

  it('disabled-кнопка не вызывает onClick', () => {
    let clicks = 0;
    render(
      <Button disabled onClick={() => clicks++}>
        Нельзя
      </Button>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Нельзя' }));
    expect(clicks).toBe(0);
  });
});

describe('SourceRef', () => {
  it('цитата «издатель. название» — якорь к блоку источников этой же страницы, query сохраняется', () => {
    renderWithRouter('/figures?category=leaders', <SourceRef source={source} />);
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('/figures?category=leaders#source-test-src');
    expect(screen.getByText('Тестовый архив. Тестовый документ').tagName).toBe('CITE');
  });

  it('внешний url не выводится в тексте зала: он открывается из блока источников', () => {
    render(<SourceRef source={{ ...source, url: 'https://example.org/doc' }} />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link').getAttribute('target')).toBeNull();
  });
});

describe('Figure', () => {
  it('рендерит img с размерами, alt и подписью', () => {
    render(<Figure src="/x.webp" alt="Описание" width={640} height={480} caption="Подпись" />);
    const img = screen.getByRole('img', { name: 'Описание' });
    expect(img.getAttribute('width')).toBe('640');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(screen.getByText('Подпись').tagName).toBe('FIGCAPTION');
  });

  it('при ошибке загрузки показывает плейсхолдер с тем же alt и пропорциями', () => {
    render(<Figure src="/broken.webp" alt="Описание" width={640} height={480} />);
    fireEvent.error(screen.getByRole('img', { name: 'Описание' }));
    const placeholder = screen.getByRole('img', { name: 'Описание' });
    expect(placeholder.tagName).toBe('DIV');
    expect(placeholder.style.aspectRatio).toBe('640 / 480');
  });
});
