import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { buildPdfHtml, type PdfDocument } from "./pdfDocument";
import { saveNativePdf } from "./nativePdfExport";
export async function exportPdf(
  doc: PdfDocument,
): Promise<"saved" | "shared" | "cancelled"> {
  const name = `Poultrix-${doc.title.replace(/[^a-z0-9]+/gi, "-") || "Report"}-${Date.now()}.pdf`;
  return saveNativePdf(buildPdfHtml(doc), name, {
    platform: Platform.OS,
    print: (html) =>
      Print.printToFileAsync({ html, width: 595, height: 842, base64: true }),
    requestDirectory: () =>
      FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(),
    createFile: (directory, filename) =>
      FileSystem.StorageAccessFramework.createFileAsync(
        directory,
        filename,
        "application/pdf",
      ),
    writeBase64: (uri, data) =>
      FileSystem.writeAsStringAsync(uri, data, {
        encoding: FileSystem.EncodingType.Base64,
      }),
    remove: (uri) => FileSystem.deleteAsync(uri, { idempotent: true }),
    cacheDirectory: FileSystem.cacheDirectory,
    sharingAvailable: Sharing.isAvailableAsync,
    share: (uri) =>
      Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: ".pdf" }),
  });
}
