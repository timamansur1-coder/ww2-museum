import type { ContentRegistry, Source, SourceId } from '../types/history';

/** Только записи с verified === true. Источники и медиа не фильтруются: у них нет статуса проверки. */
export function selectVerified(c: ContentRegistry): ContentRegistry {
  return {
    ...c,
    facts: c.facts.filter((x) => x.verified),
    events: c.events.filter((x) => x.verified),
    people: c.people.filter((x) => x.verified),
  };
}

/** В production — только проверенное; в dev — всё, чтобы непроверенное было видно с пометкой. */
export function selectPublished(
  c: ContentRegistry,
  production: boolean = import.meta.env.PROD,
): ContentRegistry {
  return production ? selectVerified(c) : c;
}

/** Записи реестра по списку id (без повторов, в порядке реестра) — для блока источников страницы. */
export function pickSources(all: readonly Source[], ids: Iterable<SourceId>): Source[] {
  const wanted = new Set(ids);
  return all.filter((s) => wanted.has(s.id));
}

/**
 * Учёт источников страницы: src(id) возвращает запись реестра (пропажа — ошибка данных, а не
 * тихо исчезнувшая ссылка) и запоминает id; used() — все запомненные записи для блока источников.
 */
export function sourceTracker(all: readonly Source[]) {
  const ids = new Set<SourceId>();
  const src = (id: SourceId): Source => {
    const found = all.find((s) => s.id === id);
    if (!found) throw new Error(`Нет источника ${id} в реестре`);
    ids.add(id);
    return found;
  };
  return { src, used: () => pickSources(all, ids) };
}
