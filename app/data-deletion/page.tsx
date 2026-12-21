import type { Metadata } from 'next';

import { LegalDocument } from '@/components/ydeck/LegalDocument';
import { legalLocaleFromParam, localizedLegalMetadata, type LegalContent } from '@/components/ydeck/legal/i18n';
import { dataDeletionEn } from '@/components/ydeck/legal/dataDeletion.en';
import { dataDeletionRu } from '@/components/ydeck/legal/dataDeletion.ru';
import { dataDeletionUz } from '@/components/ydeck/legal/dataDeletion.uz';
import type { Locale } from '@/components/ydeck/types';

const englishMetadata: Metadata = {
  title: 'User Data Deletion | YDeck',
  description: 'Instructions for requesting deletion of data associated with YDeck.',
  alternates: {
    canonical: '/data-deletion',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'User Data Deletion | YDeck',
    description: 'Instructions for requesting deletion of data associated with YDeck.',
    url: '/data-deletion',
    type: 'website',
  },
};

const content: Record<Locale, LegalContent> = { en: dataDeletionEn, ru: dataDeletionRu, uz: dataDeletionUz };

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const locale = legalLocaleFromParam(params?.lang);
  return localizedLegalMetadata(englishMetadata, locale, content[locale]);
}

export default async function DataDeletionPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const locale = legalLocaleFromParam(params?.lang);
  const page = content[locale];

  return (
    <LegalDocument
      activePath="/data-deletion"
      description={page.description}
      locale={locale}
      sections={page.sections}
      title={page.title}
    >
      {page.body}
    </LegalDocument>
  );
}
