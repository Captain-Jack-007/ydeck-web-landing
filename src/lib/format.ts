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

/** Currencies whose prices are shown in whole units: nobody prices in tiyin. */
const WHOLE_UNIT_CURRENCIES = new Set(["UZS"]);

/** `amountMinor` is in hundredths (cents, tiyin). `locale` is the console's language; without it the browser's own. */
export function formatCurrencyMinor(amountMinor: number, currency: string, locale?: Locale) {
  const whole = WHOLE_UNIT_CURRENCIES.has(currency.toUpperCase());
  return new Intl.NumberFormat(locale ? INTL_LOCALE[locale] : undefined, {
    style: "currency",
    currency,
    ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  }).format(amountMinor / 100);
}
