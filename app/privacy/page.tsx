import type { Metadata } from 'next';

import { LegalDocument } from '@/components/ydeck/LegalDocument';
import { legalLocaleFromParam, localizedLegalMetadata, type LegalContent } from '@/components/ydeck/legal/i18n';
import { privacyEn } from '@/components/ydeck/legal/privacy.en';
import { privacyRu } from '@/components/ydeck/legal/privacy.ru';
import { privacyUz } from '@/components/ydeck/legal/privacy.uz';
import type { Locale } from '@/components/ydeck/types';

const englishMetadata: Metadata = {
  title: 'Privacy Policy | YDeck',
  description: 'Learn how YDeck collects, uses, protects and manages information.',
  alternates: {
    canonical: '/privacy',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'Privacy Policy | YDeck',
    description: 'Learn how YDeck collects, uses, protects and manages information.',
    url: '/privacy',
    type: 'website',
  },
};

const content: Record<Locale, LegalContent> = { en: privacyEn, ru: privacyRu, uz: privacyUz };

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const locale = legalLocaleFromParam(params?.lang);
  return localizedLegalMetadata(englishMetadata, locale, content[locale]);
}

export default async function PrivacyPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const locale = legalLocaleFromParam(params?.lang);
  const page = content[locale];

  return (
    <LegalDocument
      activePath="/privacy"
      description={page.description}
      locale={locale}
      sections={page.sections}
      title={page.title}
    >
      {page.body}
    </LegalDocument>
  );
}
