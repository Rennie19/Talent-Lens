// Browser-side text extraction: zip / pdf / docx / txt. Runs on the recruiter's machine,
// so large zips never hit serverless body-size limits.
export interface ExtractedResume {
  fileName: string;
  text: string;
  error?: string;
}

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
    try {
      const text = (await textFromBuffer(j.name, await j.read())).replace(/\u0000/g, "").trim();
      if (text.length < 50) {
        out.push({ fileName: j.name, text, error: "No readable text found (scanned or image-only file?)" });
      } else {
        out.push({ fileName: j.name, text });
      }
    } catch (e) {
      out.push({ fileName: j.name, text: "", error: `Could not read file: ${(e as Error).message}` });
    }
  }
  return out;
}
