import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { content } from '../data';
import { renderWithRouter } from '../test/renderWithRouter';

describe('/figures', () => {
  it('все личности карточками FigureCard; у каждой — все её источники со ссылкой в архив', async () => {
    renderWithRouter('/figures');
    expect(await screen.findByRole('heading', { level: 1, name: 'Личности' })).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(content.people.length);
    const zhukov = screen.getByRole('article', { name: 'Георгий Константинович Жуков' });
    expect(
      within(zhukov)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/archive#source-bse-zhukov', '/archive#source-se-zhukov']);
    expect(within(zhukov).getByText('1896–1974 · СССР')).toBeTruthy();
    expect(within(zhukov).getByText('Военачальники')).toBeTruthy();
    expect(within(zhukov).getByText('Без фотографии')).toBeTruthy();
  });

  it('вкладки пишут ?category= и сужают список; all и мусор — «Все личности»', async () => {
    const { router } = renderWithRouter('/figures');
    const counts = { leaders: 6, commanders: 7, 'heroes-and-science': 4 };
    for (const [id, label] of [
      ['leaders', 'Политические лидеры'],
      ['commanders', 'Военачальники'],
      ['heroes-and-science', 'Герои фронта и учёные'],
    ] as const) {
      fireEvent.click(await screen.findByRole('button', { name: label }));
      expect(router.state.location.search).toBe(`?category=${id}`);
      expect(screen.getAllByRole('article')).toHaveLength(counts[id]);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Все личности' }));
    expect(router.state.location.search).toBe('');
    expect(screen.getAllByRole('article')).toHaveLength(17);
  });

  it('?category=all открывает «Все личности»', async () => {
    renderWithRouter('/figures?category=all');
    const all = await screen.findByRole('button', { name: 'Все личности' });
    expect(all.getAttribute('aria-pressed')).toBe('true');
  });
});
