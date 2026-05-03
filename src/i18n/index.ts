import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import { I18nManager } from 'react-native';

import en from './locales/en.json';
import he from './locales/he.json';

const locales = Localization.getLocales();
const region = locales[0]?.regionCode ?? '';
const languageCode = locales[0]?.languageCode ?? 'en';

// Default to English; switch to Hebrew if device is in Israel or set to Hebrew.
const defaultLanguage =
  region === 'IL' || languageCode === 'he' ? 'he' : 'en';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    he: { translation: he },
  },
  lng: defaultLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export const isRTL = (lang: string) => lang === 'he';

export const applyRTL = (lang: string) => {
  const shouldBeRTL = isRTL(lang);
  if (I18nManager.isRTL !== shouldBeRTL) {
    I18nManager.allowRTL(shouldBeRTL);
    I18nManager.forceRTL(shouldBeRTL);
  }
};

applyRTL(defaultLanguage);

export default i18n;
