import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { content } from '../data';
import { renderWithRouter } from '../test/renderWithRouter';

describe('/figures', () => {
  it('все личности карточками FigureCard; у каждой — все её источники со ссылкой на блок источников', async () => {
    renderWithRouter('/figures');
    expect(await screen.findByRole('heading', { level: 1, name: 'Личности' })).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(content.people.length);
    const zhukov = screen.getByRole('article', { name: 'Георгий Константинович Жуков' });
    expect(
      within(zhukov)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href'))
        .filter((href) => href?.includes('#source-')),
    ).toEqual(['/figures#source-bse-zhukov', '/figures#source-se-zhukov']);
    expect(within(zhukov).getByText('1896–1974 · СССР')).toBeTruthy();
    expect(within(zhukov).getByText('Военачальники')).toBeTruthy();
    // Портрет с лицензией и ссылкой на страницу файла; у кого фото нет — плейсхолдер
    const portrait = within(zhukov).getByRole('img', { name: 'Портрет Г. К. Жукова' });
    expect(portrait.getAttribute('loading')).toBe('lazy');
    expect(portrait.getAttribute('width')).toBeTruthy();
    expect(within(zhukov).getByText(/Общественное достояние/)).toBeTruthy();
    expect(
      within(zhukov).getByRole('link', { name: 'Страница файла на Wikimedia Commons' }),
    ).toBeTruthy();
    const tuleberdiev = screen.getByRole('article', { name: 'Чолпонбай Тулебердиев' });
    expect(within(tuleberdiev).getByText('Без фотографии')).toBeTruthy();
  });

  it('вкладки пишут ?category= и сужают список; all и мусор — «Все личности»', async () => {
    const { router } = renderWithRouter('/figures');
    // В тестах (dev) видны и непроверенные записи: 22 справки
    const counts = { leaders: 6, commanders: 7, 'heroes-and-science': 9, kyrgyzstan: 8 };
    for (const [id, label] of [
      ['leaders', 'Политические лидеры'],
      ['commanders', 'Военачальники'],
      ['heroes-and-science', 'Герои и учёные'],
      ['kyrgyzstan', 'Кыргызстан'],
    ] as const) {
      fireEvent.click(await screen.findByRole('button', { name: label }));
      expect(router.state.location.search).toBe(`?category=${id}`);
      expect(screen.getAllByRole('article')).toHaveLength(counts[id]);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Все личности' }));
    expect(router.state.location.search).toBe('');
    expect(screen.getAllByRole('article')).toHaveLength(22);
  });

  it('?category=all открывает «Все личности»', async () => {
    renderWithRouter('/figures?category=all');
    const all = await screen.findByRole('button', { name: 'Все личности' });
    expect(all.getAttribute('aria-pressed')).toBe('true');
  });

  it('вкладка «Кыргызстан» — срез по залу: Панфилов в ней и среди военачальников', async () => {
    renderWithRouter('/figures?category=kyrgyzstan');
    expect(await screen.findByRole('article', { name: 'Иван Васильевич Панфилов' })).toBeTruthy();
    expect(screen.getByRole('article', { name: 'Токтогон Алтыбасарова' })).toBeTruthy();
    expect(screen.getByRole('article', { name: 'Дуйшенкул Шопоков' })).toBeTruthy();
    expect(screen.queryByRole('article', { name: 'Георгий Константинович Жуков' })).toBeNull();
  });

  it('ссылка «Источник» раскрывает блок источников и подсвечивает запись', async () => {
    renderWithRouter('/figures');
    const zhukov = await screen.findByRole('article', { name: 'Георгий Константинович Жуков' });
    const details = document.getElementById('sources') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    const [link] = within(zhukov).getAllByRole('link', { name: /Жуков Георгий/ });
    if (!link) throw new Error('нет ссылки на источник');
    fireEvent.click(link);
    const item = await screen.findByText((_, el) => el?.id === 'source-bse-zhukov');
    expect(details.open).toBe(true);
    expect(item.dataset.highlight).toBe('true');
  });
});
