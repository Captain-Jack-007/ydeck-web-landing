"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import {
  MAX_INTERVALS_PER_DAY,
  WEEKDAYS,
  businessHoursIssue,
  emptyBusinessHours,
  hasOpenHours,
  hoursSummary,
} from "@/src/api/sales-operator/agent-setup";
import type { BusinessHours, SourceSuggestion, Weekday } from "@/src/api/sales-operator/agent-setup";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * Opening hours per weekday.
 *
 * Each day is a switch, closed or open, with its times shown while it is open.
 * A day with no time range is closed. Until hours are entered here the server
 * has only the old free-text line, which is shown as it is: the editor does not
 * guess a schedule out of a sentence.
 *
 * `changedElsewhere` means that line was edited outside this page after hours
 * were saved here, so what the agent reads is no longer these ranges. Saving
 * again replaces it, and the person should know that before pressing Save.
 *
 * A week with no day open is "not set", not "closed every day": the agent then
 * never tells a customer the shop is closed. The days say so until one is
 * switched on.
 *
 * `suggestion` is what the company knowledge says, offered with a Use button:
 * as the hours when none are set, beside them when they differ. `sourcesText`
 * is the sources' own words, shown when they could not be read as a week.
 */

const DEFAULT_SLOT = { from: "09:00", to: "18:00" };
const WORKDAYS_AFTER_MONDAY: Weekday[] = ["tue", "wed", "thu", "fri"];

export function BusinessHoursEditor({
  value,
  note,
  changedElsewhere,
  disabled,
  saving,
  onSave,
  suggestion = null,
  sourcesText = null,
}: {
  value: BusinessHours | null;
  note: string;
  changedElsewhere: boolean;
  disabled: boolean;
  saving: boolean;
  onSave: (hours: BusinessHours) => void;
  suggestion?: SourceSuggestion<BusinessHours>;
  sourcesText?: string | null;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<BusinessHours>(value ?? emptyBusinessHours());
  const [touched, setTouched] = useState(false);

  const serverKey = JSON.stringify(value);
  useEffect(() => {
    setDraft(value ?? emptyBusinessHours());
    setTouched(false);
  }, [serverKey]); // keyed on the content, not the object: the parent rebuilds it each render

  const change = (day: Weekday, slots: BusinessHours[Weekday]) => {
    setDraft((previous) => ({ ...previous, [day]: slots }));
    setTouched(true);
  };

  const copyMonday = () => {
    setDraft((previous) => ({
      ...previous,
      ...Object.fromEntries(WORKDAYS_AFTER_MONDAY.map((day) => [day, previous.mon.map((slot) => ({ ...slot }))])),
    }));
    setTouched(true);
  };

  const dayName = (day: Weekday) => t(WEEKDAYS.find((entry) => entry.key === day)!.label);
  const issue = businessHoursIssue(draft);
  const locked = disabled || saving;
  const notSet = !touched && !hasOpenHours(value) && !(value === null && note.trim());
  const suggested = suggestion ? hoursSummary(suggestion.value) : [];

  return (
    <div className="field" id="field-hours">
      <span className="lbl">{t("hours.title")}</span>

      {value === null && note.trim() ? <small>{t("hours.usesText", { text: note.trim() })}</small> : null}
      {changedElsewhere ? <small className="hours__warn">{t("hours.changedElsewhere", { text: note.trim() })}</small> : null}
      {notSet ? <small>{t("hours.notSetHint")}</small> : null}

      {suggestion && !touched ? (
        <div className={suggestion.state === "empty" ? "sources-hours" : "sources-hours sources-hours--differs"}>
          <span className="lbl">
            {suggestion.state === "empty"
              ? <span className="loc-text__state loc-text__state--suggested">{t("common.suggested")}</span>
              : <small>{t("basics.sources.label")}</small>}
          </span>
          <ul className="sources-hours__days">
            {suggested.map(({ day, slots }) => <li key={day}><span>{dayName(day)}</span> <span>{slots}</span></li>)}
          </ul>
          <button
            className={suggestion.state === "empty" ? "btn primary sm" : "btn sm"}
            type="button"
            disabled={locked}
            onClick={() => onSave(suggestion.value)}
          >
            {suggestion.state === "empty" ? t("hours.useSources") : t("basics.sources.use")}
          </button>
        </div>
      ) : !suggestion && notSet && sourcesText ? (
        <small>{t("hours.sourcesText", { text: sourcesText })}</small>
      ) : null}

      <div className="hours">
        {WEEKDAYS.map(({ key }) => {
          const slots = draft[key] ?? [];
          const open = slots.length > 0;
          const day = dayName(key);
          return (
            <div className="hours__day" key={key}>
              <label className="hours__name" htmlFor={`hours-${key}`}>{day}</label>
              <span className="hours__state">
                <span className={open ? "" : "muted"}>{open ? t("hours.open") : notSet ? t("hours.notSet") : t("hours.closed")}</span>
                <span className="sw">
                  <input
                    type="checkbox"
                    role="switch"
                    id={`hours-${key}`}
                    checked={open}
                    disabled={locked}
                    onChange={(event) => change(key, event.target.checked ? [{ ...DEFAULT_SLOT }] : [])}
                  />
                  <span />
                </span>
              </span>

              {open ? (
                <div className="hours__slots">
                  {slots.map((slot, index) => (
                    <span className="hours__slot" key={index}>
                      <input
                        className="input"
                        type="time"
                        value={slot.from}
                        disabled={locked}
                        aria-label={t("hours.opens", { day })}
                        onChange={(event) => change(key, slots.map((entry, at) => (at === index ? { ...entry, from: event.target.value } : entry)))}
                      />
                      <span aria-hidden>–</span>
                      <input
                        className="input"
                        type="time"
                        value={slot.to}
                        disabled={locked}
                        aria-label={t("hours.closes", { day })}
                        onChange={(event) => change(key, slots.map((entry, at) => (at === index ? { ...entry, to: event.target.value } : entry)))}
                      />
                      {/* The last range is removed with the switch, so a day is
                          never left open with no times in it. */}
                      {slots.length > 1 ? (
                        <button
                          className="icon-btn"
                          type="button"
                          disabled={locked}
                          aria-label={t("hours.remove", { day })}
                          onClick={() => change(key, slots.filter((_, at) => at !== index))}
                        >
                          <Icon name="i-x" size={14} />
                        </button>
                      ) : null}
                    </span>
                  ))}
                  <span className="hours__more">
                    {slots.length < MAX_INTERVALS_PER_DAY ? (
                      <button className="link" type="button" disabled={locked} onClick={() => change(key, [...slots, { from: "", to: "" }])}>
                        {t("hours.addBreak")}
                      </button>
                    ) : null}
                    {key === "mon" ? (
                      <button className="link" type="button" disabled={locked} onClick={copyMonday}>
                        {t("hours.copyMonday")}
                      </button>
                    ) : null}
                  </span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {touched && issue ? (
        <small className="loc-text__error">{t(issue.key, { day: dayName(issue.day), max: MAX_INTERVALS_PER_DAY })}</small>
      ) : null}

      {touched ? (
        <div className="loc-text__acts">
          <button className="btn primary sm" type="button" disabled={locked || issue !== null} onClick={() => onSave(draft)}>
            {saving ? t("common.saving") : t("hours.save")}
          </button>
          <button
            className="btn sm"
            type="button"
            disabled={saving}
            onClick={() => { setDraft(value ?? emptyBusinessHours()); setTouched(false); }}
          >
            {t("common.discard")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
