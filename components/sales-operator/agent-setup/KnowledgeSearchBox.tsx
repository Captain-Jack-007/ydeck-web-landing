"use client";

import { useRef, useState } from "react";
import * as knowledgeApi from "@/src/api/sales-operator/knowledge";
import type { KnowledgeSearchResult } from "@/src/api/sales-operator/knowledge";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * "Search your files": the owner asks what a customer would ask and sees the parts of their files the agent
 * would read for it, best first. Nothing is sent to a customer, and nothing is saved.
 */
export function KnowledgeSearchBox({ workspaceId, disabled }: { workspaceId: string; disabled: boolean }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<"idle" | "searching" | "done" | "failed">("idle");
  const [results, setResults] = useState<KnowledgeSearchResult[]>([]);
  const pending = useRef<AbortController | null>(null);

  async function search() {
    const text = query.trim();
    if (!text) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setState("searching");
    try {
      const found = await knowledgeApi.searchKnowledgeFiles(workspaceId, text, controller.signal);
      if (controller.signal.aborted) return;
      setResults(found);
      setState("done");
    } catch {
      if (controller.signal.aborted) return;
      setResults([]);
      setState("failed");
    }
  }

  return (
    <div className="knowledge-search" id="knowledge-search">
      <b>{t("knowledge.search.title")}</b>
      <small className="muted">{t("knowledge.search.hint")}</small>
      <form
        className="knowledge-search__row"
        role="search"
        onSubmit={(event) => { event.preventDefault(); void search(); }}
      >
        <input
          className="input"
          type="search"
          value={query}
          maxLength={500}
          disabled={disabled}
          placeholder={t("knowledge.search.placeholder")}
          aria-label={t("knowledge.search.title")}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button className="btn sm" type="submit" disabled={disabled || !query.trim() || state === "searching"}>
          {t("knowledge.search.button")}
        </button>
      </form>
      <div role="status" aria-live="polite">
        {state === "failed" ? <small className="muted">{t("knowledge.search.failed")}</small> : null}
        {state === "done" && results.length === 0 ? <small className="muted">{t("knowledge.search.empty")}</small> : null}
      </div>
      {state === "done" && results.length > 0 ? (
        <ol className="knowledge-search__results">
          {results.map((result) => {
            const place = knowledgeApi.searchResultPlace(result);
            return (
              <li key={result.chunkId}>
                <small className="muted">
                  {result.sourceTitle}
                  {place ? <>{" · "}{t(place.key, { value: place.value })}</> : null}
                </small>
                <p>{result.text.length > 320 ? `${result.text.slice(0, 320).trimEnd()}…` : result.text}</p>
              </li>
            );
          })}
        </ol>
      ) : null}
    </div>
  );
}
