"use client";

import { useEffect, useState } from "react";
import { ConfirmationDialog } from "@/components/account/ui";
import { tableMappingIssue } from "@/src/api/sales-operator/knowledge";
import type {
  KnowledgeTableMapping,
  KnowledgeTableView,
  TableColumnRole,
} from "@/src/api/sales-operator/knowledge";
import type { MessageKey } from "@/src/i18n/keys";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * Check which column of an uploaded spreadsheet is which.
 *
 * The server proposes a mapping and builds one fact per row from it. A wrong
 * guess (the code column read as the price, say) makes every fact from the file
 * wrong at once, so the owner is shown the first rows under the proposed
 * headings and can correct them. Saving rebuilds that source's facts.
 */

const ROLES: { key: TableColumnRole; label: MessageKey }[] = [
  { key: "name", label: "knowledge.table.role.name" },
  { key: "code", label: "knowledge.table.role.code" },
  { key: "price", label: "knowledge.table.role.price" },
  { key: "currency", label: "knowledge.table.role.currency" },
  { key: "unit", label: "knowledge.table.role.unit" },
  { key: "description", label: "knowledge.table.role.description" },
];

const MAPPED_BY: Record<KnowledgeTableView["mappingBy"], MessageKey> = {
  rules: "knowledge.table.by.rules",
  model: "knowledge.table.by.model",
  owner: "knowledge.table.by.owner",
};

export function TableMappingDialog({
  title,
  table,
  busy,
  canEdit,
  onCancel,
  onSave,
}: {
  title: string;
  table: KnowledgeTableView | null;
  busy: boolean;
  canEdit: boolean;
  onCancel: () => void;
  onSave: (mapping: KnowledgeTableMapping) => void;
}) {
  const { t, tn } = useI18n();
  const [mapping, setMapping] = useState<KnowledgeTableMapping | null>(table?.mapping ?? null);

  useEffect(() => { setMapping(table?.mapping ?? null); }, [table]);

  if (!table || !mapping) return null;

  const issue = tableMappingIssue(mapping, table.columns.length);
  const roleOf = (index: number) => ROLES.find((role) => mapping[role.key] === index)?.label ?? null;
  const columnName = (index: number) => {
    const header = table.columns.find((column) => column.index === index)?.header;
    return header?.trim() ? header.trim() : t("knowledge.table.column", { number: index + 1 });
  };

  return (
    <ConfirmationDialog
      open
      title={t("knowledge.table.title", { title })}
      description={tn("knowledge.table.rows", table.rowCount)}
      confirmLabel={t("knowledge.table.save")}
      confirmVariant="primary"
      loading={busy}
      disabled={!canEdit || issue !== null}
      onCancel={onCancel}
      onConfirm={() => onSave(mapping)}
    >
      <div className="form">
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>{t(MAPPED_BY[table.mappingBy])}</p>

        <label className="table-map__header">
          <input
            type="checkbox"
            checked={mapping.hasHeader}
            disabled={!canEdit || busy}
            onChange={(event) => setMapping({ ...mapping, hasHeader: event.target.checked })}
          />
          {t("knowledge.table.header")}
        </label>

        <div className="form-2">
          {ROLES.map((role) => (
            <div className="field" key={role.key}>
              <label htmlFor={`map-${role.key}`}>{t(role.label)}</label>
              <select
                className="input"
                id={`map-${role.key}`}
                value={mapping[role.key] === null ? "" : String(mapping[role.key])}
                disabled={!canEdit || busy}
                onChange={(event) => setMapping({
                  ...mapping,
                  [role.key]: event.target.value === "" ? null : Number(event.target.value),
                })}
              >
                <option value="">{t("knowledge.table.none")}</option>
                {table.columns.map((column) => (
                  <option key={column.index} value={column.index}>{columnName(column.index)}</option>
                ))}
              </select>
            </div>
          ))}
        </div>

        {issue ? <small className="loc-text__error">{t(issue)}</small> : null}

        {table.sampleRows.length > 0 ? (
          <div className="tbl-wrap table-map__sample">
            <table>
              <thead>
                <tr>
                  {table.columns.map((column) => (
                    <th key={column.index}>
                      {columnName(column.index)}
                      {roleOf(column.index) ? <small>{t(roleOf(column.index)!)}</small> : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.sampleRows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {table.columns.map((column) => <td key={column.index}>{row[column.index] ?? ""}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </ConfirmationDialog>
  );
}
