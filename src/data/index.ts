import type { ContentRegistry } from '../types/history';

// Реестр наполняется только материалами с проверяемым источником (см. CONTENT_GUIDE).
// Сейчас пуст намеренно: исторический контент ещё не собран и не проверен.
export const content: ContentRegistry = {
  sources: [],
  facts: [],
  events: [],
  people: [],
  media: [],
};
