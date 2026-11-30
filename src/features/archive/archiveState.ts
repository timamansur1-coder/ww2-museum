import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { Source } from '../../types/history';

type Kind = Source['kind'];

/** Группы фильтра «Тип источника»: каждая объединяет один или несколько `kind`. */
export const SOURCE_TYPES = [
  { id: 'archival', label: 'Архивные документы', kinds: ['archive', 'document'] },
  { id: 'scholarly', label: 'Научные труды', kinds: ['book', 'database'] },
  { id: 'memoir', label: 'Мемуары', kinds: ['memoir'] },
  { id: 'official', label: 'Официальные сводки', kinds: ['official-report'] },
  { id: 'reference', label: 'Музеи и справочники', kinds: ['museum', 'encyclopedia'] },
] as const satisfies readonly { id: string; label: string; kinds: readonly Kind[] }[];
export type SourceTypeId = (typeof SOURCE_TYPES)[number]['id'];

export const KIND_LABELS: Record<Kind, string> = {
  archive: 'Архив',
  document: 'Документ',
  book: 'Научное издание',
  database: 'База данных',
  memoir: 'Мемуары',
  'official-report': 'Официальная сводка',
  museum: 'Музей',
  encyclopedia: 'Справочник',
};

export const typeOf = (kind: Kind): SourceTypeId =>
  SOURCE_TYPES.find((t) => (t.kinds as readonly Kind[]).includes(kind))?.id ?? 'reference';

/** Поиск без учёта регистра по названию, издателю и шифру; пустой запрос не фильтрует. */
export function filterSources(
  sources: readonly Source[],
  { type, q }: { type: SourceTypeId | null; q: string },
): Source[] {
  const needle = q.trim().toLocaleLowerCase('ru');
  return sources.filter(
    (s) =>
      (!type || typeOf(s.kind) === type) &&
      (!needle ||
        [s.title, s.publisher, s.reference ?? ''].some((f) =>
          f.toLocaleLowerCase('ru').includes(needle),
        )),
  );
}

/** Разбор `?type=&q=&source=`: неизвестный тип и несуществующий источник игнорируются. */
export function readArchiveParams(params: URLSearchParams, sources: readonly Source[]) {
  const type = SOURCE_TYPES.find((t) => t.id === params.get('type'))?.id ?? null;
  const q = params.get('q') ?? '';
  const id = params.get('source');
  const sourceId = sources.some((s) => s.id === id) ? id : null;
  return { type, q, sourceId };
}

export function useArchiveState(sources: readonly Source[]) {
  const [params, setParams] = useSearchParams();
  const { type, q, sourceId } = readArchiveParams(params, sources);
  const visible = useMemo(() => filterSources(sources, { type, q }), [sources, type, q]);

  const update = (key: 'type' | 'q' | 'source', value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  return {
    type,
    q,
    visible,
    open: sources.find((s) => s.id === sourceId) ?? null,
    setType: (t: SourceTypeId | null) => update('type', t),
    setQuery: (text: string) => update('q', text),
    openSource: (id: string) => update('source', id),
    close: () => update('source', null),
  };
}
