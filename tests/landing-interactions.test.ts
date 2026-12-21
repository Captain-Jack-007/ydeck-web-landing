import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

async function source(path: string) {
  return readFile(new URL(path, import.meta.url), "utf8");
}

test("mobile waitlist validation keeps invalid required fields visible and focusable", async () => {
  const form = await source("../components/WaitlistForm.tsx");

  assert.match(form, /function validateRequiredFields\(form: HTMLFormElement\)/);
  assert.match(form, /setMobileStep\(1\);[\s\S]*invalidControl\.focus\(\);[\s\S]*invalidControl\.reportValidity\(\)/);
  assert.match(form, /function handleMobileContinue\(\)/);
  assert.match(form, /onClick=\{handleMobileContinue\}/);
  assert.match(form, /noValidate/);
  assert.match(form, /window\.matchMedia\("\(max-width: 760px\)"\)/);
  assert.doesNotMatch(form, /onClick=\{\(\) => setMobileStep\(2\)\}/);
});

test("final CTA decorations cannot intercept pointer input", async () => {
  const finalCta = await source("../components/ydeck/sections/FinalCTA.tsx");

  assert.match(finalCta, /noise-overlay pointer-events-none absolute inset-0/);
  assert.match(finalCta, /pointer-events-none absolute inset-0 bg-\[radial-gradient/);
  assert.match(finalCta, /relative z-10 mx-auto flex max-w-5xl/);
});

test("landing navigation exposes an accessible mobile disclosure", async () => {
  const page = await source("../components/ydeck/YDeckPage.tsx");

  assert.match(page, /Menu,/);
  assert.match(page, /X,/);
  assert.match(page, /aria-controls="agent-mobile-nav"/);
  assert.match(page, /aria-expanded=\{menuOpen\}/);
  assert.match(page, /id="agent-mobile-nav"/);
  assert.match(page, /event\.key !== "Escape"/);
  assert.match(page, /menuButtonRef\.current\?\.focus\(\)/);
  assert.match(page, /onClick=\{\(\) => setMenuOpen\(false\)\}/);
  const copy = await source("../components/ydeck/landingCopy.ts");
  assert.match(copy, /openMenu: "Open menu"/);
  assert.match(copy, /openMenu: "Открыть меню"/);
  assert.match(copy, /openMenu: "Menyuni ochish"/);
});

test("landing navigation sends authenticated users to the console", async () => {
  const page = await source("../components/ydeck/YDeckPage.tsx");

  assert.match(page, /const \{ status: authStatus \} = useAuth\(\)/);
  assert.match(page, /authStatus === "authenticated"/);
  assert.match(page, /authStatus === "unauthenticated" \|\| authStatus === "error"/);
  // Authenticated visitors go to the workspace; everyone else to sign-up,
  // because the agent's pages sit behind sign-in and sent guests to a login
  // form with no way to make an account.
  assert.match(page, /isAuthenticated \? "\/workspace" : "\/auth\/sign-up"/);
  const copy = await source("../components/ydeck/landingCopy.ts");
  assert.match(copy, /console: "Go to workspace"/);
  assert.match(copy, /console: "В рабочее пространство"/);
  assert.match(copy, /console: "Ish maydoniga"/);
});

test("landing locale changes update the current URL before reload", async () => {
  const page = await source("../components/ydeck/YDeckPage.tsx");

  assert.match(page, /function handleLocaleChange\(nextLocale: Locale\)/);
  assert.match(page, /url\.searchParams\.set\("lang", nextLocale\)/);
  assert.match(page, /window\.history\.replaceState\(\{\}, "", url\)/);
  assert.match(page, /onClick=\{\(\) => handleLocaleChange\(option\.locale\)\}/);
});

test("public contact actions use the canonical Globance legal email identity", async () => {
  const constants = await source("../components/ydeck/constants.ts");
  const templates = await source("../components/ydeck/sections/TemplatesSection.tsx");
  const content = await source("../components/ydeck/i18n/localeContent.tsx");
  const legalPage = await source("../components/ydeck/LegalPage.tsx");
  const legalCopy = await source("../components/ydeck/data/legalPages.ts");

  assert.match(constants, /contactEmail = 'admin@globance\.co'/);
  assert.match(constants, /contactHref = `mailto:\$\{contactEmail\}`/);
  assert.match(templates, /if \(ctaType === 'contact_sales'\) return contactHref/);
  assert.equal((content.match(/\['(?:Contact|Контакт|Aloqa)', contactHref\]/g) ?? []).length, 3);
  assert.match(legalPage, /href=\{contactHref\}/);
  assert.equal((legalCopy.match(/\$\{contactEmail\}/g) ?? []).length, 9);

  for (const file of [constants, templates, content, legalPage, legalCopy]) {
    assert.doesNotMatch(file, /ydeck\.ai/);
  }
});

test("Meta legal pages expose canonical public routes and required disclosures", async () => {
  const privacyPage = await source("../app/privacy/page.tsx");
  const termsPage = await source("../app/terms/page.tsx");
  const deletionPage = await source("../app/data-deletion/page.tsx");
  const privacy = await source("../components/ydeck/legal/privacy.en.tsx");
  const terms = await source("../components/ydeck/legal/terms.en.tsx");
  const deletion = await source("../components/ydeck/legal/dataDeletion.en.tsx");
  const documentShell = await source("../components/ydeck/LegalDocument.tsx");
  const legalData = await source("../components/ydeck/data/legal.ts");
  const legalI18n = await source("../components/ydeck/legal/i18n.ts");
  const footer = await source("../components/ydeck/sections/Footer.tsx");
  const content = await source("../components/ydeck/i18n/localeContent.tsx");

  assert.match(privacyPage, /title: 'Privacy Policy \| YDeck'/);
  assert.match(privacyPage, /description: 'Learn how YDeck collects, uses, protects and manages information\.'/);
  assert.match(privacyPage, /canonical: '\/privacy'/);
  assert.match(privacy, /Instagram and Meta Platform Data/);
  assert.match(privacy, /YDeck does not sell Instagram message data/);
  assert.match(privacy, /AI and Automated Processing/);
  assert.match(privacy, /href="\/settings\/account\?action=delete-account"/);

  assert.match(termsPage, /title: 'Terms of Service \| YDeck'/);
  assert.match(termsPage, /canonical: '\/terms'/);
  assert.match(terms, /Instagram Sales Agent/);
  assert.match(terms, /AI-Generated Content/);
  assert.match(terms, /laws of Hong Kong/);

  assert.match(deletionPage, /title: 'User Data Deletion \| YDeck'/);
  assert.match(deletionPage, /canonical: '\/data-deletion'/);
  assert.match(deletion, /YDeck Data Deletion Request/);
  assert.match(deletion, /Do not email your password, API keys, access tokens/);
  assert.match(deletion, /Option 2: Revoke Meta Authorization/);

  for (const page of [privacyPage, termsPage, deletionPage]) {
    assert.match(page, /index: true/);
    assert.match(page, /follow: true/);
    assert.doesNotMatch(page, /RequireAuth|redirect\(|router\.replace/);
    assert.match(page, /legalLocaleFromParam\(params\?\.lang\)/);
  }

  // Russian and Uzbek pages get translated browser tab titles.
  for (const page of [privacyPage, termsPage, deletionPage]) {
    assert.match(page, /export async function generateMetadata/);
    assert.match(page, /localizedLegalMetadata\(englishMetadata, locale, content\[locale\]\)/);
  }

  // Security uses the shared legal layout, so it shows the legal menu.
  const securityPage = await source("../app/security/page.tsx");
  assert.match(securityPage, /<LegalDocument/);
  assert.match(securityPage, /activePath="\/security"/);
  assert.match(securityPage, /export async function generateMetadata/);

  for (const key of ["privacy", "terms", "dataDeletion"]) {
    for (const locale of ["ru", "uz"]) {
      const localized = await source(`../components/ydeck/legal/${key}.${locale}.tsx`);
      assert.match(localized, /LegalContactDetails locale="(ru|uz)"/);
    }
  }
  const deletionRu = await source("../components/ydeck/legal/dataDeletion.ru.tsx");
  const deletionUz = await source("../components/ydeck/legal/dataDeletion.uz.tsx");
  assert.match(deletionRu, /YDeck Data Deletion Request/);
  assert.match(deletionUz, /YDeck Data Deletion Request/);

  // Legal pages open in English without ?lang, for Meta review and search engines.
  assert.match(legalI18n, /return isYDeckLocale\(raw\) \? raw : 'en';/);
  assert.match(documentShell, /<main id="legal-content"/);
  assert.match(documentShell, /aria-label=\{chrome\.navLabel\}/);
  assert.match(legalI18n, /navLabel: 'Legal page navigation'/);
  assert.match(legalData, /legalName: 'GLOBANCE GROUP LIMITED'/);
  assert.match(legalData, /email: 'admin@globance\.co'/);
  assert.match(legalData, /display: '21 December 2026'/);
  assert.match(legalData, /href: '\/security'/);
  assert.match(footer, /'\/privacy', '\/terms', '\/security', '\/data-deletion'/);
  assert.match(content, /legal: \['Privacy', 'Terms', 'Security', 'Data Deletion'\]/);
});
