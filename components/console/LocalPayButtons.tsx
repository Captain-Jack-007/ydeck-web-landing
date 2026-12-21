"use client";

import { useState } from "react";
import { Button } from "@/components/account/ui";
import type { LocalCheckoutItem, LocalPaymentProvider } from "@/src/api/billing";
import { getHumanErrorMessage } from "@/src/api/client";
import type { Locale } from "@/src/i18n/locales";
import { useBilling } from "@/src/providers/billing-provider";
import { useI18n } from "@/src/providers/i18n-provider";

const PROVIDER_NAMES: Record<LocalPaymentProvider, string> = { payme: "Payme", click: "Click" };

/** Payme's checkout speaks Uzbek, Russian and English; both Uzbek scripts get Uzbek. */
export function paymentPageLanguage(locale: Locale): "uz" | "ru" | "en" {
  if (locale === "ru") return "ru";
  if (locale === "uz-Latn" || locale === "uz-Cyrl") return "uz";
  return "en";
}

/**
 * One button for each provider the server takes payments with. Pressing one
 * makes an order and sends the person to that provider's payment page; they
 * come back to /settings/billing/payment, which shows how it went.
 */
export function LocalPayButtons({ item, providers }: { item: LocalCheckoutItem; providers: LocalPaymentProvider[] }) {
  const { t, locale } = useI18n();
  const { payLocal } = useBilling();
  const [busy, setBusy] = useState<LocalPaymentProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (providers.length === 0) return null;
  return (
    <div className="local-pay">
      <div className="local-pay__buttons">
        {providers.map((provider) => (
          <Button
            key={provider}
            type="button"
            variant="secondary"
            loading={busy === provider}
            disabled={busy !== null}
            onClick={async () => {
              setBusy(provider);
              setError(null);
              try {
                await payLocal(provider, item, paymentPageLanguage(locale));
              } catch (payError) {
                setError(getHumanErrorMessage(payError));
                setBusy(null);
              }
            }}
          >
            {t("pay.with", { provider: PROVIDER_NAMES[provider] })}
          </Button>
        ))}
      </div>
      {error ? <small className="local-pay__error" role="alert">{error}</small> : null}
    </div>
  );
}
