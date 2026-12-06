"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { loadCalibration, type CalibrationExample } from "@/lib/calibration";
import { extractFromFiles, type ExtractedResume } from "@/lib/extract";
import { ROLES } from "@/lib/roles";
import { supabase } from "@/lib/supabase";
import type { Job, ScreenResult } from "@/lib/types";
import { btnGhost, btnPrimary, Card, Stepper } from "@/components/ui";

const CONCURRENCY = 3;

async function screenOne(job: Job, resume: string, calibration: CalibrationExample[]): Promise<ScreenResult> {
  const { benchmark_text: benchmark, ...jd } = job;
  let lastErr = "Screening failed";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch("/api/screen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jd, resume, calibration, benchmark }),
      });
      const data = await res.json();
      if (res.ok) return data as ScreenResult;
      lastErr = data.error || lastErr;
    } catch (e) {
      lastErr = (e as Error).message;
    }
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  throw new Error(lastErr);
}

export default function UploadPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [job, setJob] = useState<Job | null>(null);
  const [resumes, setResumes] = useState<ExtractedResume[]>([]);
  const [reading, setReading] = useState(false);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("jobs")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data, error: e }) => {
        if (e || !data) setError("Job not found.");
        else setJob(data as Job);
      });
  }, [id]);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setReading(true);
    setError("");
    try {
      const out = await extractFromFiles(Array.from(files));
      if (!out.length) setError("No PDF, DOCX or TXT resumes found in that upload.");
      setResumes(out);
    } catch (e) {
      setError(`Could not open the upload: ${(e as Error).message}`);
    } finally {
      setReading(false);
    }
  }

  async function parseAll() {
    if (!job) return;
    setRunning(true);
    setDone(0);
    setError("");
    const queue = [...resumes];
    let failedInsert = "";
    // What recruiters have taught the AI for this role so far (empty on the first run).
    const { examples } = await loadCalibration(job.role);

    const worker = async () => {
      for (let r = queue.shift(); r; r = queue.shift()) {
        // Keep the original file so recruiters can open the real PDF later.
        let filePath: string | null = null;
        if (r.blob.size > 0) {
          const safe = r.fileName.replace(/[^A-Za-z0-9._-]/g, "_");
          const path = `${job.id}/${crypto.randomUUID()}-${safe}`;
          const up = await supabase.storage.from("resumes").upload(path, r.blob, { contentType: r.blob.type || undefined });
          if (!up.error) filePath = path;
        }
        const words = r.text ? r.text.split(/\s+/).filter(Boolean).length : 0;
        const base = { job_id: job.id, file_name: r.fileName, file_path: filePath, resume_text: r.text, word_count: words };
        let row: Record<string, unknown>;
        if (r.error) {
          row = { ...base, name: r.fileName, status: "error", error: r.error };
        } else {
          try {
            const s = await screenOne(job, r.text, examples);
            row = { ...base, status: "done", ...s };
          } catch (e) {
            row = { ...base, name: r.fileName, status: "error", error: (e as Error).message };
          }
        }
        const { error: dbErr } = await supabase.from("candidates").insert(row);
        if (dbErr) failedInsert = dbErr.message;
        setDone((d) => d + 1);
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    if (failedInsert) {
      setError(`Some results could not be saved: ${failedInsert}`);
      setRunning(false);
      return;
    }
    router.push(`/jobs/${job.id}/results`);
  }

  const readable = resumes.filter((r) => !r.error).length;

  return (
    <div>
      <Stepper current={2} />
      <Link href={job ? `/role/${ROLES.find((r) => r.name === job.role)?.slug ?? ""}` : "/"} className="text-sm text-muted hover:text-accent">
        ← Edit JD
      </Link>
      <h1 className="mb-1 mt-2 text-3xl font-semibold tracking-tight">Upload resumes</h1>
      <p className="mb-8 text-muted">
        {job ? (
          <>
            Screening for <span className="text-ink">{job.title}</span>. Upload the ZIP you downloaded from LinkedIn
            (PDF, DOCX and TXT resumes are supported).
          </>
        ) : (
          "Loading job…"
        )}
      </p>

      <Card>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".zip,.pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => onFiles(e.target.files)}
        />
        <button
          type="button"
          disabled={running}
          onClick={() => inputRef.current?.click()}
          className="grid w-full place-items-center rounded-xl border-2 border-dashed border-line px-6 py-14 text-center transition hover:border-accent/60 disabled:opacity-50"
        >
          <span className="text-lg font-medium">{reading ? "Reading files…" : "Click to choose a ZIP of resumes"}</span>
          <span className="mt-1 text-sm text-muted">You can also pick individual PDF / DOCX / TXT files</span>
        </button>

        {resumes.length > 0 && (
          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span>
                <span className="font-semibold text-accent">{readable}</span> of {resumes.length} resumes readable
              </span>
            </div>
            <ul className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-line bg-panel2/50 p-3 text-sm">
              {resumes.map((r, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span className="truncate">{r.fileName}</span>
                  <span className={r.error ? "text-bad" : "text-good"}>{r.error ? "unreadable" : "ready"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {running && (
          <div className="mt-6">
            <div className="mb-2 text-sm text-muted">
              Screening {done} of {resumes.length}… keep this tab open.
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-panel2">
              <div
                className="h-full bg-gradient-to-r from-accent to-accent2 transition-all"
                style={{ width: `${(done / Math.max(resumes.length, 1)) * 100}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <button className={btnGhost} disabled={running} onClick={() => inputRef.current?.click()}>
            {resumes.length ? "Choose different files" : "Choose files"}
          </button>
          <button className={btnPrimary} disabled={running || readable === 0 || !job} onClick={parseAll}>
            {running ? "Screening…" : `Auto-run & parse ${readable || ""} resumes`}
          </button>
        </div>
      </Card>

      {error && <p className="mt-4 rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>}
    </div>
  );
}
