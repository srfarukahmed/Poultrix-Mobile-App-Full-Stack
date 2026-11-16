import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { buildPdfHtml, type PdfDocument } from "./pdfDocument";
export async function exportPdf(
  doc: PdfDocument,
): Promise<"saved" | "shared" | "cancelled"> {
  const file = await Print.printToFileAsync({
    html: buildPdfHtml(doc),
    width: 595,
    height: 842,
  });
  const name = `Poultrix-${doc.title.replace(/[^a-z0-9]+/gi, "-")}-${Date.now()}`;
  if (Platform.OS === "android") {
    const permissions =
      await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!permissions.granted) return "cancelled";
    const uri = await FileSystem.StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      name,
      "application/pdf",
    );
    const data = await FileSystem.readAsStringAsync(file.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    await FileSystem.writeAsStringAsync(uri, data, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return "saved";
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/pdf",
      UTI: ".pdf",
    });
    return "shared";
  }
  throw new Error("PDF sharing is unavailable on this device.");
}
