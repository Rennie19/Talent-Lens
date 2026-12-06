// Browser-side text extraction: zip / pdf / docx / txt. Runs on the recruiter's machine,
// so large zips never hit serverless body-size limits.
export interface ExtractedResume {
  fileName: string;
  text: string;
  blob: Blob;
  error?: string;
}

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/plain",
};

const SUPPORTED = ["pdf", "docx", "txt", "md"];
const extOf = (n: string) => n.split(".").pop()?.toLowerCase() ?? "";

async function textFromBuffer(name: string, buf: ArrayBuffer): Promise<string> {
  const ext = extOf(name);
  if (ext === "pdf") {
    const { getDocumentProxy, extractText } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  }
  if (ext === "docx") {
    const mammoth = await import("mammoth/mammoth.browser");
    const { value } = await mammoth.extractRawText({ arrayBuffer: buf });
    return value;
  }
  return new TextDecoder().decode(buf);
}

export async function extractFromFiles(files: File[]): Promise<ExtractedResume[]> {
  const out: ExtractedResume[] = [];
  const jobs: { name: string; read: () => Promise<ArrayBuffer> }[] = [];

  for (const f of files) {
    if (extOf(f.name) === "zip") {
      const JSZip = (await import("jszip")).default;
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      zip.forEach((path, entry) => {
        const base = path.split("/").pop() ?? path;
        if (entry.dir || path.startsWith("__MACOSX") || base.startsWith(".")) return;
        if (!SUPPORTED.includes(extOf(base))) return;
        jobs.push({ name: base, read: () => entry.async("arraybuffer") });
      });
    } else if (SUPPORTED.includes(extOf(f.name))) {
      jobs.push({ name: f.name, read: () => f.arrayBuffer() });
    }
  }

  for (const j of jobs) {
    let buf: ArrayBuffer | null = null;
    try {
      buf = await j.read();
      const blob = new Blob([buf], { type: MIME[extOf(j.name)] ?? "application/octet-stream" });
      // Parsers may detach the buffer, so hand them a copy and keep the original for the Blob.
      const text = (await textFromBuffer(j.name, buf.slice(0))).replace(/\u0000/g, "").trim();
      if (text.length < 50) {
        out.push({ fileName: j.name, text, blob, error: "No readable text found (scanned or image-only file?)" });
      } else {
        out.push({ fileName: j.name, text, blob });
      }
    } catch (e) {
      out.push({
        fileName: j.name,
        text: "",
        blob: new Blob(buf ? [buf] : []),
        error: `Could not read file: ${(e as Error).message}`,
      });
    }
  }
  return out;
}
