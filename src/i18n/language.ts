export type Locale = 'bg' | 'en';
const preference = 'umniche.language';

const browser = globalThis as typeof globalThis & {
  location?: { search: string; href: string; replace: (url: string) => void };
};
function readLanguage(): Locale {
  if (!browser.location) return 'bg';
  const query = new URLSearchParams(browser.location.search).get('lang');
  if (query === 'en' || query === 'bg') return query;
  try {
    return localStorage.getItem(preference) === 'en' ? 'en' : 'bg';
  } catch {
    return 'bg';
  }
}

// A full navigation rebuilds language-specific boards and menus together.
export const locale = readLanguage();
export const english = locale === 'en';

export function changeLanguage(next: Locale) {
  try {
    localStorage.setItem(preference, next);
  } catch {
    // The URL also works when persistent storage is blocked.
  }
  if (!browser.location) return;
  const url = new URL(browser.location.href);
  url.searchParams.set('lang', next);
  browser.location.replace(url.href);
}
