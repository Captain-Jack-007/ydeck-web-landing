export const legalDates = {
  effective: {
    display: '21 December 2026',
    iso: '2026-12-21',
  },
  updated: {
    display: '21 December 2026',
    iso: '2026-12-21',
  },
} as const;

export const legalCompany = {
  legalName: 'GLOBANCE GROUP LIMITED',
  jurisdiction: 'Hong Kong',
  email: 'admin@globance.co',
  businessWebsite: 'https://globance.ai',
  productWebsite: 'https://ydeck.app',
} as const;

export const legalNavigation = [
  { key: 'privacy', label: 'Privacy', href: '/privacy' },
  { key: 'terms', label: 'Terms', href: '/terms' },
  { key: 'security', label: 'Security', href: '/security' },
  { key: 'dataDeletion', label: 'Data Deletion', href: '/data-deletion' },
] as const;

export type LegalSectionLink = {
  id: string;
  label: string;
};
