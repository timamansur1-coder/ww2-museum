import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithRouter } from '../../test/renderWithRouter';
import { NAV_ITEMS } from './navItems';
import { PageShell } from './PageShell';

describe('PageShell', () => {
  it('skip-link ведёт на main, а main принимает фокус', () => {
    renderWithRouter('/', <PageShell theme="war">контент</PageShell>);
    const skip = screen.getByRole('link', { name: 'Перейти к содержанию' });
    const main = screen.getByRole('main');
    expect(skip.getAttribute('href')).toBe(`#${main.id}`);
    expect(main.getAttribute('tabindex')).toBe('-1');
    expect(main.dataset.theme).toBe('war');
  });

  it('навигация содержит все залы с router-ссылками', () => {
    renderWithRouter('/', <PageShell>x</PageShell>);
    const nav = screen.getByRole('navigation', { name: 'Залы музея', hidden: true });
    const hrefs = [...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(NAV_ITEMS.map((i) => i.href));
  });

  it('кнопка меню открывает и закрывает навигацию, Esc возвращает фокус', () => {
    renderWithRouter('/', <PageShell>x</PageShell>);
    const toggle = screen.getByRole('button', { name: 'Залы' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(toggle.getAttribute('aria-controls') ?? '')?.dataset.open).toBe(
      'true',
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });
});
