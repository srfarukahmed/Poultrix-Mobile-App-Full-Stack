export interface NativePdfPorts {
  platform: string;
  print(html: string): Promise<{ base64?: string }>;
  requestDirectory(): Promise<{ granted: boolean; directoryUri?: string }>;
  createFile(directory: string, name: string): Promise<string>;
  writeBase64(uri: string, data: string): Promise<void>;
  remove(uri: string): Promise<void>;
  cacheDirectory: string | null;
  sharingAvailable(): Promise<boolean>;
  share(uri: string): Promise<void>;
}
export async function saveNativePdf(
  html: string,
  filename: string,
  ports: NativePdfPorts,
): Promise<"saved" | "shared" | "cancelled"> {
  const generated = await ports.print(html);
  const data = generated.base64;
  // Validate before creating a destination: Expo Go may not permit reading Print's global cache URI.
  if (!data || !data.startsWith("JVBERi0"))
    throw new Error("PDF generation failed. Please try again.");
  if (ports.platform === "android") {
    const permission = await ports.requestDirectory();
    if (!permission.granted) return "cancelled";
    if (!permission.directoryUri)
      throw new Error("Unable to access the selected folder.");
    const uri = await ports.createFile(permission.directoryUri, filename);
    try {
      await ports.writeBase64(uri, data);
    } catch (error) {
      await ports.remove(uri).catch(() => {});
      throw error;
    }
    return "saved";
  }
  if (!(await ports.sharingAvailable()))
    throw new Error("PDF sharing is unavailable on this device.");
  if (!ports.cacheDirectory)
    throw new Error("PDF cache is unavailable on this device.");
  const uri = ports.cacheDirectory + filename;
  await ports.writeBase64(uri, data);
  await ports.share(uri);
  return "shared";
}
