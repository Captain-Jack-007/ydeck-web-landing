"use client";

import { useEffect, useMemo, useState } from "react";
import { LANGUAGES } from "@/src/api/sales-operator/agent-setup";
import type { AgentSetupLanguage, LanguageTexts, UzbekScript } from "@/src/api/sales-operator/agent-setup";

/**
 * One text in the four languages the agent writes in.
 *
 * Saved with a button rather than on blur: the four boxes are one message, and
 * saving each as the person tabs between them would send half-edited text to
 * customers in the meantime.
 *
 * Only the languages that changed are sent. That matters for Uzbek: the server
 * keeps the other script in step only while it is still automatic, so sending
 * an untouched script back would mark it as written by the owner and freeze it.
 *
 * `suggested` means the server has never had this text saved: what is shown is
 * its built-in wording. The person may be perfectly happy with it, so "Use this
 * text" saves all four languages as they stand, in one click. That is the one
 * time every language is sent, because accepting them all is the point.
 */
export function LocalizedTextEditor({
  id,
  label,
  hint,
  value,
  automatic,
  maxLength,
  disabled,
  saving,
  suggested = false,
  saved = false,
  onSave,
}: {
  id: string;
  label: string;
  hint?: string;
  value: LanguageTexts;
  automatic: UzbekScript[];
  maxLength: number;
  disabled: boolean;
  saving: boolean;
  /** The text is still the built-in wording and has never been saved. */
  suggested?: boolean;
  /** The server holds a saved copy of this text. */
  saved?: boolean;
  onSave: (changed: Partial<LanguageTexts>) => void;
}) {
  const [language, setLanguage] = useState<AgentSetupLanguage>("en");
  const [draft, setDraft] = useState<LanguageTexts>(value);

  // The server's copy replaces the draft whenever it changes: after a save, and
  // after a reload forced by somebody else's edit.
  const serverKey = LANGUAGES.map(({ key }) => value[key] ?? "").join("\u0000");
  useEffect(() => { setDraft(value); }, [serverKey]); // keyed on the text, not the object: the parent rebuilds it each render

  const changed = useMemo(() => {
    const result: Partial<LanguageTexts> = {};
    for (const { key } of LANGUAGES) {
      if ((draft[key] ?? "").trim() !== (value[key] ?? "").trim()) result[key] = (draft[key] ?? "").trim();
    }
    return result;
  }, [draft, value]);

  const changedKeys = Object.keys(changed) as AgentSetupLanguage[];
  const emptyLanguage = changedKeys.find((key) => !changed[key]);
  const isAutomatic = (language === "uz-Latn" || language === "uz-Cyrl")
    && automatic.includes(language)
    && !changedKeys.includes(language);

  return (
    <div className="field loc-text" id={`${id}-field`}>
      <span className="lbl" id={`${id}-label`}>
        {label}
        {changedKeys.length > 0
          ? null
          : suggested
            ? <span className="loc-text__state loc-text__state--suggested">Suggested</span>
            : saved
              ? <span className="loc-text__state loc-text__state--saved">Saved · all 4 languages</span>
              : null}
      </span>
      {hint ? <small>{hint}</small> : null}

      <div className="seg loc-text__langs" role="group" aria-label={`${label}: language`}>
        {LANGUAGES.map(({ key, label: languageLabel }) => (
          <button key={key} type="button" aria-pressed={language === key} onClick={() => setLanguage(key)}>
            {languageLabel}
            {changedKeys.includes(key) ? <span className="loc-text__dot" aria-label="edited" /> : null}
          </button>
        ))}
      </div>

      <textarea
        className="input"
        id={`${id}-${language}`}
        aria-labelledby={`${id}-label`}
        rows={3}
        maxLength={maxLength}
        value={draft[language] ?? ""}
        disabled={disabled || saving}
        onChange={(event) => setDraft((previous) => ({ ...previous, [language]: event.target.value }))}
      />

      {isAutomatic ? (
        <small>Written automatically from the other Uzbek script. Edit it if it reads wrong.</small>
      ) : null}
      {emptyLanguage ? (
        <small className="loc-text__error">
          The {LANGUAGES.find((entry) => entry.key === emptyLanguage)?.label} text cannot be empty.
        </small>
      ) : null}

      {changedKeys.length > 0 ? (
        <div className="loc-text__acts">
          <button
            className="btn primary sm"
            type="button"
            disabled={disabled || saving || Boolean(emptyLanguage)}
            onClick={() => onSave(changed)}
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <button className="btn sm" type="button" disabled={saving} onClick={() => setDraft(value)}>
            Discard changes
          </button>
        </div>
      ) : suggested ? (
        <div className="loc-text__acts">
          <button
            className="btn primary sm"
            type="button"
            disabled={disabled || saving}
            onClick={() => onSave(Object.fromEntries(LANGUAGES.map(({ key }) => [key, (value[key] ?? "").trim()])) as LanguageTexts)}
          >
            {saving ? "Saving…" : "Use this text"}
          </button>
          <small>Saves the suggested text in all four languages. You can still edit any of them.</small>
        </div>
      ) : null}
    </div>
  );
}
