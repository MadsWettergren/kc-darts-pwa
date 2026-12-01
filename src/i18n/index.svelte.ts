import { da, type MessageKey } from './da';

export type Locale = 'da';

const messages: Record<Locale, Record<MessageKey, string>> = { da };

// Reactive: when the locale changes later, every t() call in a template updates.
let locale = $state<Locale>('da');

export function setLocale(next: Locale) {
  locale = next;
}

export function t(key: MessageKey, params?: Record<string, string | number>): string {
  const text = messages[locale][key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}