import type { Metadata } from 'next';

import { LegalDocument, LegalSection } from '@/components/ydeck/LegalDocument';
import { legalCopy } from '@/components/ydeck/data/legalPages';
import { legalLocaleFromParam, localizedLegalMetadata } from '@/components/ydeck/legal/i18n';

const englishMetadata: Metadata = {
  title: 'Security | YDeck',
  description: legalCopy.en.pages.security.intro,
  alternates: {
    canonical: '/security',
  },
  robots: {
    index: true,
    follow: true,
  },
};

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const locale = legalLocaleFromParam(params?.lang);
  const page = legalCopy[locale].pages.security;
  return localizedLegalMetadata(englishMetadata, locale, { title: page.eyebrow, description: page.intro });
}

/**
 * The Security page uses the same layout as Privacy, Terms and Data deletion, so it
 * has the legal menu. Its text stays in components/ydeck/data/legalPages.ts.
 */
export default async function SecurityPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const locale = legalLocaleFromParam(params?.lang);
  const page = legalCopy[locale].pages.security;
  const sections = page.sections.map((section, index) => ({
    id: `security-${index + 1}`,
    label: section.title,
  }));

  return (
    <LegalDocument
      activePath="/security"
      description={page.intro}
      locale={locale}
      sections={sections}
      title={page.title}
    >
      {page.sections.map((section, index) => (
        <LegalSection key={section.title} id={`security-${index + 1}`} title={section.title}>
          <p>{section.body}</p>
        </LegalSection>
      ))}
    </LegalDocument>
  );
}
