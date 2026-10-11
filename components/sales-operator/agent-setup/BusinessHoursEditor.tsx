"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import {
  MAX_INTERVALS_PER_DAY,
  WEEKDAYS,
  businessHoursIssue,
  emptyBusinessHours,
} from "@/src/api/sales-operator/agent-setup";
import type { BusinessHours, Weekday } from "@/src/api/sales-operator/agent-setup";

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
}: {
  value: BusinessHours | null;
  note: string;
  changedElsewhere: boolean;
  disabled: boolean;
  saving: boolean;
  onSave: (hours: BusinessHours) => void;
}) {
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

  const issue = touched ? businessHoursIssue(draft) : null;
  const locked = disabled || saving;

  return (
    <div className="field" id="field-hours">
      <span className="lbl">Business hours</span>

      {value === null && note.trim() ? (
        <small>The agent currently uses this text: &ldquo;{note.trim()}&rdquo;. Enter hours below to replace it.</small>
      ) : null}
      {changedElsewhere ? (
        <small className="hours__warn">
          The hours were changed somewhere else. The agent now uses: &ldquo;{note.trim()}&rdquo;. Saving here replaces that.
        </small>
      ) : null}

      <div className="hours">
        {WEEKDAYS.map(({ key, label }) => {
          const slots = draft[key] ?? [];
          const open = slots.length > 0;
          return (
            <div className="hours__day" key={key}>
              <label className="hours__name" htmlFor={`hours-${key}`}>{label}</label>
              <span className="hours__state">
                <span className={open ? "" : "muted"}>{open ? "Open" : "Closed"}</span>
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
                        aria-label={`${label} opens`}
                        onChange={(event) => change(key, slots.map((entry, at) => (at === index ? { ...entry, from: event.target.value } : entry)))}
                      />
                      <span aria-hidden>–</span>
                      <input
                        className="input"
                        type="time"
                        value={slot.to}
                        disabled={locked}
                        aria-label={`${label} closes`}
                        onChange={(event) => change(key, slots.map((entry, at) => (at === index ? { ...entry, to: event.target.value } : entry)))}
                      />
                      {/* The last range is removed with the switch, so a day is
                          never left open with no times in it. */}
                      {slots.length > 1 ? (
                        <button
                          className="icon-btn"
                          type="button"
                          disabled={locked}
                          aria-label={`Remove this time range on ${label}`}
                          onClick={() => change(key, slots.filter((_, at) => at !== index))}
                        >
                          <Icon name="i-x" size={14} />
                        </button>
                      ) : null}
                    </span>
                  ))}
                  <span className="hours__more">
                    {slots.length < MAX_INTERVALS_PER_DAY ? (
                      <button
                        className="link"
                        type="button"
                        disabled={locked}
                        onClick={() => change(key, [...slots, { from: "", to: "" }])}
                      >
                        Add a break
                      </button>
                    ) : null}
                    {key === "mon" ? (
                      <button className="link" type="button" disabled={locked} onClick={copyMonday}>
                        Copy Monday to weekdays
                      </button>
                    ) : null}
                  </span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {issue ? <small className="loc-text__error">{issue}</small> : null}

      {touched ? (
        <div className="loc-text__acts">
          <button
            className="btn primary sm"
            type="button"
            disabled={locked || businessHoursIssue(draft) !== null}
            onClick={() => onSave(draft)}
          >
            {saving ? "Saving…" : "Save hours"}
          </button>
          <button
            className="btn sm"
            type="button"
            disabled={saving}
            onClick={() => { setDraft(value ?? emptyBusinessHours()); setTouched(false); }}
          >
            Discard changes
          </button>
        </div>
      ) : null}
    </div>
  );
}
