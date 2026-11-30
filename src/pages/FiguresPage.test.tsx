import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { content } from '../data';
import { renderWithRouter } from '../test/renderWithRouter';

// Vitest — не production: selectPublished показывает и непроверенные записи

describe('/figures', () => {
  it('все биографии карточками HeroCard со ссылкой на источник в архиве', async () => {
    renderWithRouter('/figures');
    expect(await screen.findByRole('heading', { level: 1, name: 'Личности' })).toBeTruthy();
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(content.people.length);
    const zhukov = screen.getByRole('article', { name: 'Георгий Константинович Жуков' });
    expect(within(zhukov).getByRole('link').getAttribute('href')).toBe(
      '/archive#source-bse-zhukov',
    );
  });

  it('фильтр по разделам пишет ?category= и сужает список; пустой раздел — сообщение', async () => {
    const { router } = renderWithRouter('/figures');
    fireEvent.click(await screen.findByRole('button', { name: 'Учёные и политики' }));
    expect(router.state.location.search).toBe('?category=science-politics');
    expect(screen.getAllByRole('article')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Герои фронта' }));
    expect(screen.getByText(/Биографии этого раздела проходят проверку/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Все' }));
    expect(router.state.location.search).toBe('');
  });
});
