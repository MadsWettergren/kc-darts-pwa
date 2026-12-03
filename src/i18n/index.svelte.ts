import { da, type MessageKey } from './da';
import { en } from './en';
import { LANGUAGE_KEY, pickLocale, type Locale } from './locale';

export type { Locale } from './locale';

const messages: Record<Locale, Record<MessageKey, string>> = { da, en };

function readChoice(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null; // storage can be blocked, and then the device's language is used
  }
}

function deviceLanguages(): readonly string[] {
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

// Reactive: when the language changes, every t() call in a template updates at once.
let locale = $state<Locale>(pickLocale(readChoice(), deviceLanguages()));

// The page's own language, for screen readers and the keyboard.
function applyToPage() {
  document.documentElement.lang = locale;
}
applyToPage();

export const i18n = {
  get locale() {
    return locale;
  },
};

// The person chose a language. It is remembered on this device.
export function setLocale(next: Locale) {
  locale = next;
  try {
    localStorage.setItem(LANGUAGE_KEY, next);
  } catch {
    // The choice then lasts until the page is closed, which is fine.
  }
  applyToPage();
}

export function t(key: MessageKey, params?: Record<string, string | number>): string {
  const text = messages[locale][key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}