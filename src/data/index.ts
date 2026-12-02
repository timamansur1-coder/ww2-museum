import type { ContentRegistry } from '../types/history';
import { events } from './events';
import { figures } from './figures';
import { sources } from './sources';

// Реестр наполняется только материалами с проверяемым источником (см. CONTENT_GUIDE).
// События и биографии — verified: false до сверки владельцем: в production не публикуются.
export const content: ContentRegistry = {
  sources,
  facts: [],
  events,
  people: figures,
  media: [],
};
