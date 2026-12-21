import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import type { LegalSectionLink } from '../data/legal';
import type { Locale } from '../types';
import { isYDeckLocale } from '../utils/localeParam';

/**
 * Legal pages open in English when no language is given, because Meta reviewers
 * and search engines load /privacy, /terms and /data-deletion without ?lang.
 */
export function legalLocaleFromParam(value: string | string[] | undefined): Locale {
  const raw = typeof value === 'string' ? value : null;
  return isYDeckLocale(raw) ? raw : 'en';
}

export type LegalContent = {
  title: string;
  description: string;
  sections: readonly LegalSectionLink[];
  body: ReactNode;
};

type LegalChrome = {
  skipLink: string;
  navLabel: string;
  legalPages: string;
  eyebrow: string;
  effectiveDate: string;
  lastUpdated: string;
  onThisPage: string;
  sectionsLabel: (title: string) => string;
  dateDisplay: string;
  email: string;
  website: string;
  home: string;
  nav: { privacy: string; terms: string; security: string; dataDeletion: string };
  translationNote: string | null;
};

export const legalChrome: Record<Locale, LegalChrome> = {
  en: {
    skipLink: 'Skip to legal content',
    navLabel: 'Legal page navigation',
    legalPages: 'Legal pages',
    eyebrow: 'Legal',
    effectiveDate: 'Effective date:',
    lastUpdated: 'Last updated:',
    onThisPage: 'On this page',
    sectionsLabel: (title) => `${title} sections`,
    dateDisplay: '21 December 2026',
    email: 'Email:',
    website: 'Website:',
    home: 'YDeck home',
    nav: { privacy: 'Privacy', terms: 'Terms', security: 'Security', dataDeletion: 'Data Deletion' },
    translationNote: null,
  },
  ru: {
    skipLink: 'Перейти к тексту документа',
    navLabel: 'Навигация по юридическим страницам',
    legalPages: 'Юридические страницы',
    eyebrow: 'Юридическая информация',
    effectiveDate: 'Дата вступления в силу:',
    lastUpdated: 'Последнее обновление:',
    onThisPage: 'На этой странице',
    sectionsLabel: (title) => `Разделы: ${title}`,
    dateDisplay: '21 декабря 2026 г.',
    email: 'Email:',
    website: 'Сайт:',
    home: 'YDeck — главная',
    nav: { privacy: 'Конфиденциальность', terms: 'Условия', security: 'Безопасность', dataDeletion: 'Удаление данных' },
    translationNote:
      'Это перевод для удобства. Если перевод расходится с английской версией, действует английская версия.',
  },
  uz: {
    skipLink: 'Hujjat matniga o‘tish',
    navLabel: 'Huquqiy sahifalar navigatsiyasi',
    legalPages: 'Huquqiy sahifalar',
    eyebrow: 'Huquqiy ma’lumot',
    effectiveDate: 'Kuchga kirish sanasi:',
    lastUpdated: 'Oxirgi yangilanish:',
    onThisPage: 'Ushbu sahifada',
    sectionsLabel: (title) => `Bo‘limlar: ${title}`,
    dateDisplay: '2026-yil 21-dekabr',
    email: 'Email:',
    website: 'Sayt:',
    home: 'YDeck bosh sahifasi',
    nav: { privacy: 'Maxfiylik', terms: 'Shartlar', security: 'Xavfsizlik', dataDeletion: 'Ma’lumotlarni o‘chirish' },
    translationNote:
      'Bu qulaylik uchun tarjima. Tarjima ingliz tilidagi versiyadan farq qilsa, ingliz tilidagi versiya amal qiladi.',
  },
};

/**
 * English pages keep their fixed metadata; Russian and Uzbek pages get a
 * translated browser tab title and description.
 */
export function localizedLegalMetadata(
  english: Metadata,
  locale: Locale,
  page: { title: string; description: string },
): Metadata {
  if (locale === 'en') return english;
  const title = `${page.title} | YDeck`;
  return {
    ...english,
    title,
    description: page.description,
    openGraph: { ...english.openGraph, title, description: page.description },
  };
}
