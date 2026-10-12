import { INTL_LOCALE, type Locale } from "@/src/i18n/locales";

/** `locale` is the console's language. Without it the browser's own is used, as before. */
export function formatDateTime(value?: string | null, locale?: Locale) {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(locale ? INTL_LOCALE[locale] : undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDate(value?: string | null, locale?: Locale) {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(locale ? INTL_LOCALE[locale] : undefined, {
    dateStyle: "medium",
  }).format(date);
}

export function formatCurrencyMinor(amountMinor: number, currency: string, locale = undefined) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(amountMinor / 100);
}
