"use client";

import { Check } from "lucide-react";
import { Panel, SettingsHeader } from "@/components/account/ui";
import { LOCALES, LOCALE_NAMES } from "@/src/i18n/locales";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * General: where Settings opens. For now it holds the console's language,
 * which used to sit in the profile menu.
 *
 * Each language is named in itself: someone looking for theirs may not read
 * the one in use. The choice is saved to the profile by the i18n provider, so
 * it follows the person to another device.
 */
export default function GeneralSettingsPage() {
  const { t, locale, setLocale } = useI18n();
  return (
    <>
      <SettingsHeader title={t("nav.general")} description={t("settings.general.text")} />
      <Panel title={t("shell.language")} description={t("settings.language.text")}>
        <div className="settings-row-list lang-list" role="radiogroup" aria-label={t("shell.language")}>
          {LOCALES.map((code) => (
            <button
              key={code}
              type="button"
              role="radio"
              aria-checked={locale === code}
              lang={code}
              className="ui-row lang-list__row"
              onClick={() => setLocale(code)}
            >
              <span className="ui-row__body"><strong>{LOCALE_NAMES[code]}</strong></span>
              {locale === code ? <Check size={18} aria-hidden /> : null}
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
}
