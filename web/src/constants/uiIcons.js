// 全站线性图标：替代各页面零散的 Emoji，保证新 UI 图标统一。
const wrap = (body) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`

export const UI_ICONS = {
  package: wrap('<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>'),
  umbrella: wrap('<path d="M4 12a8 8 0 0 1 16 0H4Z"/><path d="M12 12v6a3 3 0 0 0 6 0"/>'),
  card: wrap('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>'),
  keys: wrap('<circle cx="8" cy="8" r="3"/><path d="m10.5 10.5 8 8M15 15l2-2M17 17l2-2"/>'),
  headphones: wrap('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="2"/><rect x="17" y="13" width="4" height="7" rx="2"/>'),
  bottle: wrap('<path d="M9 3h6v3l2 3v11H7V9l2-3V3Z"/><path d="M7 12h10"/>'),
  phone: wrap('<path d="M6 3h4l2 5-3 2a14 14 0 0 0 5 5l2-3 5 2v4c0 1-1 2-2 2C10 20 4 14 4 5c0-1 1-2 2-2Z"/>'),
  tool: wrap('<path d="m14 6 4-4 4 4-4 4"/><path d="m17 10-9 9a2.8 2.8 0 0 1-4-4l9-9"/>'),
  compass: wrap('<circle cx="12" cy="12" r="9"/><path d="m15 9-2 5-4 1 2-5 4-1Z"/>'),
  book: wrap('<path d="M4 19V5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2Z"/><path d="M8 7h6M8 11h6"/>'),
  food: wrap('<path d="M6 3v8M9 3v8M6 7h3M7.5 11v10"/><path d="M17 3c-2 2-2 5 0 7v11"/>'),
  pin: wrap('<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'),
  hand: wrap('<path d="M7 13V6a2 2 0 1 1 4 0v5"/><path d="M11 11V5a2 2 0 1 1 4 0v7"/><path d="M15 12V8a2 2 0 1 1 4 0v7c0 3-2 6-6 6H9c-3 0-5-2-5-5v-4a2 2 0 0 1 4 0"/>'),
  doc: wrap('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'),
  heart: wrap('<path d="M20 9c0 5-8 10-8 10S4 14 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1Z"/>'),
  bell: wrap('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>'),
  grid: wrap('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h7v7h-7z"/>'),
  settings: wrap('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3v-4h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.4 7l2.8-2.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3h4v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L20 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4h-.2a1.7 1.7 0 0 0-1.8 1Z"/>'),
  search: wrap('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>')
}

const CAT_ICON = {
  card: 'card',
  umbrella: 'umbrella',
  keys: 'keys',
  electronics: 'headphones',
  bottle: 'bottle',
  bag: 'package',
  cloth: 'package',
  watch: 'package',
  other: 'package'
}

export function iconForCat(cat) {
  return UI_ICONS[CAT_ICON[cat] || 'package']
}
