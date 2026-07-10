"use client";

import { useState } from "react";
import type { ReportTable } from "@/lib/reportTables";

export interface ColumnDef {
  key: string;
  label: string;
  type?: "text" | "boolean" | "json" | "readonly";
  width?: string;
}

type Row = { id: string } & Record<string, unknown>;

export function EditableSection({
  title,
  description,
  table,
  crawlJobId,
  columns,
  initialRows,
  emptyRow,
  allowAdd = true,
}: {
  title: string;
  description?: string;
  table: ReportTable;
  crawlJobId: string;
  columns: ColumnDef[];
  initialRows: Row[];
  emptyRow?: Record<string, unknown>;
  allowAdd?: boolean;
}) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [saving, setSaving] = useState(false);

  async function persist(id: string, key: string, value: unknown) {
    setSaving(true);
    await fetch(`/api/report/${table}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: value }),
    }).catch(() => undefined);
    setSaving(false);
  }

  function updateLocal(id: string, key: string, value: unknown) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  }

  async function addRow() {
    const res = await fetch(`/api/report/${table}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ crawlJobId, ...(emptyRow ?? {}) }),
    });
    const body = await res.json();
    if (res.ok) setRows((prev) => [...prev, body.row]);
  }

  async function deleteRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
    await fetch(`/api/report/${table}/${id}`, { method: "DELETE" }).catch(() => undefined);
  }

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">{title}</h2>
          {description && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
          )}
        </div>
        {allowAdd && (
          <button
            onClick={addRow}
            className="shrink-0 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            + Add row
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">Nothing detected.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className="px-3 py-2 font-medium">
                    {c.label}
                  </th>
                ))}
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-zinc-100 dark:border-zinc-800">
                  {columns.map((c) => (
                    <td key={c.key} className="px-3 py-2 align-top">
                      <Cell
                        column={c}
                        value={row[c.key]}
                        onChange={(v) => updateLocal(row.id, c.key, v)}
                        onCommit={(v) => persist(row.id, c.key, v)}
                      />
                    </td>
                  ))}
                  <td className="px-3 py-2 align-top">
                    <button
                      onClick={() => deleteRow(row.id)}
                      className="text-xs text-red-600 hover:underline dark:text-red-400"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {saving && <p className="mt-1 text-xs text-zinc-400">Saving…</p>}
    </section>
  );
}

function Cell({
  column,
  value,
  onChange,
  onCommit,
}: {
  column: ColumnDef;
  value: unknown;
  onChange: (value: unknown) => void;
  onCommit: (value: unknown) => void;
}) {
  if (column.type === "readonly") {
    return (
      <span className="block max-w-xs break-all text-zinc-600 dark:text-zinc-400">
        {value === null || value === undefined || value === "" ? "—" : String(value)}
      </span>
    );
  }

  if (column.type === "boolean") {
    return (
      <input
        type="checkbox"
        checked={!!value}
        onChange={(e) => {
          onChange(e.target.checked);
          onCommit(e.target.checked);
        }}
      />
    );
  }

  if (column.type === "json") {
    return (
      <textarea
        defaultValue={JSON.stringify(value ?? null, null, 2)}
        rows={3}
        className="w-56 rounded border border-zinc-300 bg-transparent p-1 font-mono text-xs dark:border-zinc-700"
        onBlur={(e) => {
          try {
            const parsed = JSON.parse(e.target.value);
            onChange(parsed);
            onCommit(parsed);
          } catch {
            // leave uncommitted if the JSON is invalid
          }
        }}
      />
    );
  }

  return (
    <input
      defaultValue={(value as string) ?? ""}
      className={`${column.width ?? "w-40"} rounded border border-transparent bg-transparent px-1 py-0.5 text-sm hover:border-zinc-300 focus:border-zinc-400 focus:outline-none dark:hover:border-zinc-700`}
      onBlur={(e) => {
        onChange(e.target.value);
        onCommit(e.target.value);
      }}
    />
  );
}
