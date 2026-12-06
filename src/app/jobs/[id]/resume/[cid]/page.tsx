"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Candidate } from "@/lib/types";
import { btnGhost, Card, Chip, ScoreRing, StrengthBadge } from "@/components/ui";

type View = "file" | "text";

export default function ResumePage() {
  const { id, cid } = useParams<{ id: string; cid: string }>();
  const [c, setC] = useState<Candidate | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [view, setView] = useState<View>("file");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const { data, error: e } = await supabase.from("candidates").select("*").eq("id", cid).single();
      if (e || !data) {
        setError("Resume not found.");
        return;
      }
      const cand = data as Candidate;
      setC(cand);
      if (cand.file_path) {
        const { data: signed } = await supabase.storage.from("resumes").createSignedUrl(cand.file_path, 3600);
        if (signed?.signedUrl) setUrl(signed.signedUrl);
      }
    })();
  }, [cid]);

  const isPdf = !!c && c.file_name.toLowerCase().endsWith(".pdf");
  // Only PDFs can be shown inline; other formats fall back to the extracted text.
  const showFile = view === "file" && isPdf && !!url;

  return (
    <div>
      <Link href={`/jobs/${id}/results`} className="text-sm text-muted hover:text-accent">
        ← Back to results
      </Link>
      {error && <p className="mt-4 text-bad">{error}</p>}
      {c && (
        <>
          <div className="mb-5 mt-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {c.status === "done" && <ScoreRing score={c.score} size={64} />}
              <div>
                <h1 className="text-2xl font-semibold">{c.name}</h1>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>{c.file_name}</span>
                  {c.status === "done" && <StrengthBadge strength={c.strength} />}
                  {c.ai_recommended && <Chip tone="good">AI recommended</Chip>}
                  {c.decision !== "pending" && <Chip>{c.decision}</Chip>}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {isPdf && url && (
                <button className={btnGhost} onClick={() => setView(view === "file" ? "text" : "file")}>
                  {view === "file" ? "Show extracted text" : "Show original PDF"}
                </button>
              )}
              {url && (
                <a href={url} target="_blank" rel="noreferrer" className={btnGhost}>
                  {isPdf ? "Open in new tab" : "Download original"}
                </a>
              )}
            </div>
          </div>

          {showFile ? (
            <iframe
              src={url!}
              title={`Resume: ${c.name}`}
              className="h-[80vh] w-full rounded-2xl border border-line bg-white"
            />
          ) : (
            <Card>
              {!isPdf && url && (
                <p className="mb-3 text-xs text-muted">This file type can&apos;t be previewed here, so the extracted text is shown. Use Download original to open the file.</p>
              )}
              {!url && <p className="mb-3 text-xs text-muted">The original file isn&apos;t stored for this candidate, so the extracted text is shown.</p>}
              <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed">{c.resume_text || "No readable text."}</pre>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
