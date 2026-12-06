import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithRouter } from '../test/renderWithRouter';

const HALLS = [
  ['/war', 'war', 'Война 1939–1945: основное'],
  ['/nuclear', 'nuclear', 'Ядерный проект'],
  ['/holocaust', 'holocaust', 'Холокост'],
  ['/kyrgyzstan', 'kyrgyzstan', 'Кыргызстан в годы войны'],
  ['/map', 'map', 'Карта и хронология'],
  ['/figures', 'figures', 'Личности'],
] as const;

const nav = () => screen.getByRole('navigation', { name: 'Залы музея', hidden: true });

describe('маршрутизация', () => {
  it('/ — главная с темой home, без активного зала', () => {
    renderWithRouter('/');
    expect(
      screen.getByRole('heading', { level: 1, name: 'World War II — Digital Museum 1939–1945' }),
    ).toBeTruthy();
    expect(screen.getByRole('main').dataset.theme).toBe('home');
    expect(nav().querySelector('[aria-current="page"]')).toBeNull();
  });

  it.each(HALLS)('%s — lazy-страница, тема %s, один h1', async (path, theme, title) => {
    renderWithRouter(path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main').dataset.theme).toBe(theme);
    expect(nav().querySelector('[aria-current="page"]')?.getAttribute('href')).toBe(path);
  });

  it('переход по ссылке меню меняет страницу и активный пункт', async () => {
    const { router } = renderWithRouter('/');
    const link = nav().querySelector<HTMLAnchorElement>('a[href="/nuclear"]');
    if (!link) throw new Error('нет ссылки /nuclear');
    fireEvent.click(link);

    expect(await screen.findByRole('heading', { level: 1, name: 'Ядерный проект' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/nuclear');
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('main').dataset.theme).toBe('nuclear');
  });

  it('логотип возвращает на главную', async () => {
    const { router } = renderWithRouter('/war');
    await screen.findByRole('heading', { level: 1, name: 'Война 1939–1945: основное' });
    fireEvent.click(screen.getByRole('link', { name: /^World War II/ }));
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'World War II — Digital Museum 1939–1945',
      }),
    ).toBeTruthy();
    expect(router.state.location.pathname).toBe('/');
  });

  it.each(['/archive', '/sources?type=memoir#source-x'])(
    '%s — отдельного архива нет: перенаправление на главную',
    async (path) => {
      const { router } = renderWithRouter(path);
      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'World War II — Digital Museum 1939–1945',
        }),
      ).toBeTruthy();
      expect(router.state.location.pathname).toBe('/');
      expect(nav().querySelector('a[href="/archive"]')).toBeNull();
    },
  );

  it('/timeline — перенаправление на /map с тем же query и якорем', async () => {
    const { router } = renderWithRouter('/timeline?year=1943&event=battle-of-kursk#source-x');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Карта и хронология' }),
    ).toBeTruthy();
    expect(router.state.location.pathname).toBe('/map');
    expect(router.state.location.search).toBe('?year=1943&event=battle-of-kursk');
    expect(router.state.location.hash).toBe('#source-x');
  });

  it('неизвестный адрес — 404 внутри общего каркаса', () => {
    renderWithRouter('/no-such-hall');
    expect(screen.getByRole('heading', { level: 1, name: 'Такого зала нет' })).toBeTruthy();
    expect(screen.getByRole('banner')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Вернуться ко входу в музей' }).getAttribute('href'),
    ).toBe('/');
  });
});
