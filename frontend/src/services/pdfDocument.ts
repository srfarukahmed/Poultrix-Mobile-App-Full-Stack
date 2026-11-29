import { modules } from "../domain";
import type { Entity, Language, Workspace } from "../domain/types";
import { translate } from "../shared/i18n/translation";
export interface PdfSection {
  title: string;
  columns: string[];
  rows: unknown[][];
}
export interface PdfDocument {
  title: string;
  subtitle?: string;
  sections: PdfSection[];
  language: Language;
}
export const escapeHtml = (v: unknown) =>
  String(v ?? "—").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function buildPdfHtml(doc: PdfDocument) {
  const t = (v: unknown) =>
    escapeHtml(
      /^\S+@\S+\.\S+$/.test(String(v)) || /^https?:\/\//.test(String(v))
        ? String(v)
        : translate(String(v ?? "—"), doc.language),
    );
  return `<!DOCTYPE html><html lang="${doc.language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t(doc.title)}</title><style>@page{size:A4;margin:16mm}*{box-sizing:border-box}body{font-family:Arial,"Noto Sans Bengali",sans-serif;color:#173B53;font-size:11px;margin:24px}header{border-bottom:3px solid #147BC1;padding-bottom:16px;margin-bottom:24px}.brand{font-size:15px;color:#147BC1;font-weight:bold}h1{font-size:25px;margin:10px 0}h2{font-size:16px;margin-top:26px}p{color:#526C81;line-height:1.6}table{border-collapse:collapse;width:100%;table-layout:fixed;margin-top:12px}thead{display:table-header-group}tr{break-inside:avoid}th{background:#E3F3FF;text-align:left}td,th{padding:9px 7px;border:1px solid #DFEBF5;overflow-wrap:anywhere;vertical-align:top}tbody tr:nth-child(even){background:#F8FBFE}@media print{body{margin:0}.print-tools{display:none}}.print-tools{padding:12px 0}button{background:#147BC1;color:white;padding:10px 18px;border:0;border-radius:8px;cursor:pointer}</style></head><body><div class="print-tools"><button onclick="window.print()">${t("Save as PDF")}</button></div><header><div class="brand">${t("Poultrix")}</div><h1>${t(doc.title)}</h1>${doc.subtitle ? `<p>${t(doc.subtitle)}</p>` : ""}</header>${doc.sections.map((s) => `<section><h2>${t(s.title)}</h2>${s.rows.length ? `<table><thead><tr>${s.columns.map((c) => `<th>${t(c)}</th>`).join("")}</tr></thead><tbody>${s.rows.map((r) => `<tr>${s.columns.map((_, i) => `<td>${t(r[i])}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p>${t("No records")}</p>`}</section>`).join("")}</body></html>`;
}
export function collectionSection(
  key: string,
  rows: Entity[],
  db: Workspace,
): PdfSection {
  const schema = modules[key];
  const fields =
    schema?.fields.filter((f) => f[2] !== "image") ||
    Object.keys(rows[0] || {})
      .filter(
        (k) =>
          ![
            "password",
            "token",
            "refreshToken",
            "photo",
            "owner",
            "id",
            "before",
            "after",
          ].includes(k),
      )
      .filter(
        (k) =>
          !/password|token|secret/i.test(k) && typeof rows[0]?.[k] !== "object",
      )
      .map((k) => [
        k,
        k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()),
      ]);
  const section = {
    title: schema?.title || key,
    columns: fields.map((f) => f[1]),
    rows: rows.map((row) =>
      fields.map(([field, , type, ref]) => {
        const value = row[field];
        if ((type === "ref" || type === "optionalRef") && value) {
          const collection = ref === "layerBatches" ? "batches" : ref;
          return (
            db[collection || ""]?.find((r: Entity) => r.id === value)?.name ||
            value
          );
        }
        return value ?? "—";
      }),
    ),
  };
  // Wide datasets use a readable record/field/value layout rather than squeezing columns onto A4.
  if (!schema || fields.length > 8)
    return {
      title: section.title,
      columns: ["Record", "Field", "Value"],
      rows: rows.flatMap((row, index) =>
        fields.map((field, column) => [
          row.name || row.id,
          field[1],
          section.rows[index][column],
        ]),
      ),
    };
  return section;
}
