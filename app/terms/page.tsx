import type { Metadata } from 'next';

import { LegalDocument } from '@/components/ydeck/LegalDocument';
import { legalLocaleFromParam, localizedLegalMetadata, type LegalContent } from '@/components/ydeck/legal/i18n';
import { termsEn } from '@/components/ydeck/legal/terms.en';
import { termsRu } from '@/components/ydeck/legal/terms.ru';
import { termsUz } from '@/components/ydeck/legal/terms.uz';
import type { Locale } from '@/components/ydeck/types';

const englishMetadata: Metadata = {
  title: 'Terms of Service | YDeck',
  description: 'Terms governing the use of YDeck services, AI agents and integrations.',
  alternates: {
    canonical: '/terms',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'Terms of Service | YDeck',
    description: 'Terms governing the use of YDeck services, AI agents and integrations.',
    url: '/terms',
    type: 'website',
  },
};

const content: Record<Locale, LegalContent> = { en: termsEn, ru: termsRu, uz: termsUz };

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const locale = legalLocaleFromParam(params?.lang);
  return localizedLegalMetadata(englishMetadata, locale, content[locale]);
}

export default async function TermsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const locale = legalLocaleFromParam(params?.lang);
  const page = content[locale];

  return (
    <LegalDocument
      activePath="/terms"
      description={page.description}
      locale={locale}
      sections={page.sections}
      title={page.title}
    >
      {page.body}
    </LegalDocument>
  );
}
