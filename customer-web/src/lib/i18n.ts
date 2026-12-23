import { useEffect } from 'react';
import { createStored } from './store';
import { appTelugu } from './telugu-app';
import { webTelugu } from './telugu-web';

export type Locale = 'en' | 'te';
export const localeStore = createStored<Locale>('organica.web.language', 'en', (value) => (value === 'te' ? 'te' : 'en'));

export const telugu = (english: string) => webTelugu[english] ?? appTelugu[english];

export function useT() {
  const locale = localeStore.use();
  return (english: string) => (locale === 'te' ? telugu(english) ?? english : english);
}

/** Keeps <html lang> in step so fonts, line heights and screen readers follow. */
export function useDocumentLanguage() {
  const locale = localeStore.use();
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
}
