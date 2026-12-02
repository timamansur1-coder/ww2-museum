import type { ContentRegistry } from '../types/history';
import { events } from './events';
import { figures } from './figures';
import { media } from './media';
import { sources } from './sources';

// Реестр наполняется только материалами с проверяемым источником (см. CONTENT_GUIDE).
// События и биографии публикуются в production только с verified: true (сверка владельцем).
export const content: ContentRegistry = {
  sources,
  facts: [],
  events,
  people: figures,
  media,
};
