// Залы из PROJECT_MASTER_PLAN.md, раздел 4.3. Страницы появятся вместе с роутером.
export const NAV_ITEMS = [
  { href: '/war', label: 'Война 1939–1945' },
  { href: '/nuclear', label: 'Ядерный проект' },
  { href: '/holocaust', label: 'Холокост' },
  { href: '/kyrgyzstan', label: 'Кыргызстан' },
  { href: '/map', label: 'Карта' },
  { href: '/timeline', label: 'Хронология' },
  { href: '/figures', label: 'Личности' },
  { href: '/archive', label: 'Архив и источники' },
] as const;
