"use client";

import { useEffect, useState } from "react";
import { ConfirmationDialog } from "@/components/account/ui";
import { tableMappingIssue } from "@/src/api/sales-operator/knowledge";
import type {
  KnowledgeTableMapping,
  KnowledgeTableView,
  TableColumnRole,
} from "@/src/api/sales-operator/knowledge";

/**
 * Check which column of an uploaded spreadsheet is which.
 *
 * The server proposes a mapping and builds one fact per row from it. A wrong
 * guess (the code column read as the price, say) makes every fact from the file
 * wrong at once, so the owner is shown the first rows under the proposed
 * headings and can correct them. Saving rebuilds that source's facts.
 */

const ROLES: { key: TableColumnRole; label: string }[] = [
  { key: "name", label: "Product or service name" },
  { key: "code", label: "Code or article number" },
  { key: "price", label: "Price" },
  { key: "currency", label: "Currency" },
  { key: "unit", label: "Unit" },
  { key: "description", label: "Description" },
];

const MAPPED_BY: Record<KnowledgeTableView["mappingBy"], string> = {
  rules: "These columns were recognised from their headings.",
  model: "These columns were proposed by Sales Agent from the first rows. Check them.",
  owner: "These columns were chosen by someone on your team.",
};

function columnName(table: KnowledgeTableView, index: number) {
  const header = table.columns.find((column) => column.index === index)?.header;
  return header?.trim() ? header.trim() : `Column ${index + 1}`;
}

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
  const [mapping, setMapping] = useState<KnowledgeTableMapping | null>(table?.mapping ?? null);

  useEffect(() => { setMapping(table?.mapping ?? null); }, [table]);

  if (!table || !mapping) return null;

  const issue = tableMappingIssue(mapping, table.columns.length);
  const roleOf = (index: number) => ROLES.find((role) => mapping[role.key] === index)?.label ?? null;

  return (
    <ConfirmationDialog
      open
      title={`Columns in "${title}"`}
      description={`${table.rowCount} row${table.rowCount === 1 ? "" : "s"}. Each row becomes one fact the agent can use once you approve it.`}
      confirmLabel="Save and rebuild"
      confirmVariant="primary"
      loading={busy}
      disabled={!canEdit || issue !== null}
      onCancel={onCancel}
      onConfirm={() => onSave(mapping)}
    >
      <div className="form">
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>{MAPPED_BY[table.mappingBy]}</p>

        <label className="table-map__header">
          <input
            type="checkbox"
            checked={mapping.hasHeader}
            disabled={!canEdit || busy}
            onChange={(event) => setMapping({ ...mapping, hasHeader: event.target.checked })}
          />
          The first row holds the column headings
        </label>

        <div className="form-2">
          {ROLES.map((role) => (
            <div className="field" key={role.key}>
              <label htmlFor={`map-${role.key}`}>{role.label}</label>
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
                <option value="">Not in this file</option>
                {table.columns.map((column) => (
                  <option key={column.index} value={column.index}>{columnName(table, column.index)}</option>
                ))}
              </select>
            </div>
          ))}
        </div>

        {issue ? <small className="loc-text__error">{issue}</small> : null}

        {table.sampleRows.length > 0 ? (
          <div className="tbl-wrap table-map__sample">
            <table>
              <thead>
                <tr>
                  {table.columns.map((column) => (
                    <th key={column.index}>
                      {columnName(table, column.index)}
                      {roleOf(column.index) ? <small>{roleOf(column.index)}</small> : null}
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
