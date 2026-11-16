import pdfMake from "pdfmake/build/pdfmake";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { bengaliFontBase64 } from "../shared/fonts/bengaliFont";
import { latinFontBase64 } from "../shared/fonts/latinFont";
import { translate } from "../shared/i18n/translation";
import type { PdfDocument } from "./pdfDocument";

pdfMake.addVirtualFileSystem({
  "HindSiliguri.ttf": bengaliFontBase64,
  "NotoSans.ttf": latinFontBase64,
});
pdfMake.addFonts({
  Latin: {
    normal: "NotoSans.ttf",
    bold: "NotoSans.ttf",
    italics: "NotoSans.ttf",
    bolditalics: "NotoSans.ttf",
  },
  Bengali: {
    normal: "HindSiliguri.ttf",
    bold: "HindSiliguri.ttf",
    italics: "HindSiliguri.ttf",
    bolditalics: "HindSiliguri.ttf",
  },
});
export async function exportPdf(
  doc: PdfDocument,
): Promise<"saved" | "shared" | "cancelled"> {
  const t = (value: unknown) => {
    const v = String(value ?? "—");
    return /^\S+@\S+\.\S+$/.test(v) || /^https?:\/\//.test(v)
      ? v
      : translate(v, doc.language);
  };
  const text = (v: unknown) =>
    (
      t(v).match(
        /[\u0980-\u09FF\u0964\u200C\u200D]+|[^\u0980-\u09FF\u0964\u200C\u200D]+/g,
      ) || []
    ).map((run) => ({
      text: run,
      font: /[\u0980-\u09FF]/.test(run) ? "Bengali" : "Latin",
    }));
  const content: Content[] = [
    {
      text: text("Poultrix"),
      fontSize: 13,
      color: "#0969AF",
      margin: [0, 0, 0, 10],
    },
    { text: text(doc.title), fontSize: 23, margin: [0, 0, 0, 10] },
    ...(doc.subtitle
      ? [
          {
            text: text(doc.subtitle),
            color: "#4C6B82",
            margin: [0, 0, 0, 14],
          } as Content,
        ]
      : []),
  ];
  for (const section of doc.sections) {
    content.push({
      text: text(section.title),
      fontSize: 15,
      margin: [0, 20, 0, 10],
    });
    if (!section.rows.length) {
      content.push({ text: text("No records"), color: "#4C6B82" });
      continue;
    }
    content.push({
      table: {
        headerRows: 1,
        widths: section.columns.map(() => "*"),
        body: [
          section.columns.map((c) => ({
            text: text(c),
            fillColor: "#CDE8FC",
            bold: true,
          })),
          ...section.rows.map((row) =>
            section.columns.map((_, i) => ({
              text: text(row[i]),
              margin: [0, 3, 0, 3] as [number, number, number, number],
            })),
          ),
        ],
      },
      layout: "lightHorizontalLines",
      fontSize: 9,
    });
  }
  const definition: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [38, 38, 38, 38],
    defaultStyle: { font: "Latin", fontSize: 10, color: "#173B53" },
    content,
    footer: (page, count) => ({
      text: `${page} / ${count}`,
      alignment: "center",
      fontSize: 8,
      color: "#4C6B82",
    }),
  };
  const blob = await pdfMake.createPdf(definition).getBlob();
  const url = URL.createObjectURL(blob),
    anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `Poultrix-${doc.title.replace(/[^a-z0-9]+/gi, "-")}-${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return "saved";
}
