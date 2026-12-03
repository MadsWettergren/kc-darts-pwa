// Which languages the app has, and which one to start in. Pure, so it is easy to test.

export const LOCALES = ['da', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

// The browser's setting for the language. Kept when all data is wiped, like the mute setting.
export const LANGUAGE_KEY = 'kc-darts-language';

// Each language's name in its own language, so a person can always find theirs.
export const LANGUAGE_NAMES: Record<Locale, string> = { da: 'Dansk', en: 'English' };

// What the browser's number and date formatting is told. English is British, so the day comes first.
export const INTL_LOCALE: Record<Locale, string> = { da: 'da-DK', en: 'en-GB' };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

// A language that was chosen wins. Otherwise the device's languages are read in order of
// preference, and the first one the app has is used, or English if it has none of them.
export function pickLocale(stored: string | null, deviceLanguages: readonly string[]): Locale {
  if (isLocale(stored)) return stored;

  for (const tag of deviceLanguages) {
    const primary = tag.toLowerCase().split(/[-_]/)[0];
    if (isLocale(primary)) return primary;
  }
  return 'en';
}