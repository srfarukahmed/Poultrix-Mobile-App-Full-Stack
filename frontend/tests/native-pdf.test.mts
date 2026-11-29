import test from "node:test";
import assert from "node:assert/strict";
import {
  saveNativePdf,
  type NativePdfPorts,
} from "../src/services/nativePdfExport.ts";
const bytes = Buffer.from("%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF");
function setup() {
  const writes: { uri: string; data: string }[] = [],
    removed: string[] = [],
    names: string[] = [],
    shared: string[] = [];
  const ports: NativePdfPorts = {
    platform: "android",
    print: async () => ({ base64: bytes.toString("base64") }),
    requestDirectory: async () => ({
      granted: true,
      directoryUri: "content://selected-folder",
    }),
    createFile: async (_directory, name) => {
      names.push(name);
      return "content://selected-report.pdf";
    },
    writeBase64: async (uri, data) => {
      writes.push({ uri, data });
    },
    remove: async (uri) => {
      removed.push(uri);
    },
    cacheDirectory: "file:///project-cache/",
    sharingAvailable: async () => true,
    share: async (uri) => {
      shared.push(uri);
    },
  };
  return { ports, writes, removed, names, shared };
}
test("Android writes Print's PDF bytes to the selected folder without reading the inaccessible global cache", async () => {
  const { ports, writes, names } = setup();
  ports.print = async () =>
    ({
      base64: bytes.toString("base64"),
      uri: "file:///inaccessible-global-cache/Print/test.pdf",
    }) as any;
  assert.equal(
    await saveNativePdf("<html>Report</html>", "Poultrix-Report.pdf", ports),
    "saved",
  );
  assert.deepEqual(names, ["Poultrix-Report.pdf"]);
  assert.equal(writes[0].uri, "content://selected-report.pdf");
  assert.deepEqual(Buffer.from(writes[0].data, "base64"), bytes);
});
test("missing or non-PDF output never creates an empty downloaded file", async () => {
  for (const base64 of [
    undefined,
    "",
    Buffer.from("not a pdf").toString("base64"),
  ]) {
    const { ports, names, writes } = setup();
    ports.print = async () => ({ base64 });
    await assert.rejects(
      saveNativePdf("html", "report.pdf", ports),
      /generation failed/,
    );
    assert.equal(names.length, 0);
    assert.equal(writes.length, 0);
  }
});
test("cancelled Android folder picker creates no file", async () => {
  const { ports, names } = setup();
  ports.requestDirectory = async () => ({ granted: false });
  assert.equal(await saveNativePdf("html", "report.pdf", ports), "cancelled");
  assert.equal(names.length, 0);
});
test("a failed Android write removes the partial PDF and never reports saved", async () => {
  const { ports, removed } = setup();
  ports.writeBase64 = async () => {
    throw Error("storage full");
  };
  await assert.rejects(
    saveNativePdf("html", "report.pdf", ports),
    /storage full/,
  );
  assert.deepEqual(removed, ["content://selected-report.pdf"]);
});
test("iOS shares a PDF reconstructed in the project's own cache", async () => {
  const { ports, writes, shared } = setup();
  ports.platform = "ios";
  assert.equal(await saveNativePdf("html", "report.pdf", ports), "shared");
  assert.equal(writes[0].uri, "file:///project-cache/report.pdf");
  assert.deepEqual(shared, [writes[0].uri]);
});
