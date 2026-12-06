"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Candidate } from "@/lib/types";
import { Card, Chip, ScoreRing, StrengthBadge } from "@/components/ui";

export default function ResumePage() {
  const { id, cid } = useParams<{ id: string; cid: string }>();
  const [c, setC] = useState<Candidate | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("candidates")
      .select("*")
      .eq("id", cid)
      .single()
      .then(({ data, error: e }) => {
        if (e || !data) setError("Resume not found.");
        else setC(data as Candidate);
      });
  }, [cid]);

  return (
    <div>
      <Link href={`/jobs/${id}/results`} className="text-sm text-muted hover:text-accent">
        ← Back to results
      </Link>
      {error && <p className="mt-4 text-bad">{error}</p>}
      {c && (
        <>
          <div className="mb-6 mt-3 flex items-center gap-4">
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
          <Card>
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed">{c.resume_text || "No readable text."}</pre>
          </Card>
          <p className="mt-3 text-xs text-muted">Showing the text extracted from the uploaded file.</p>
        </>
      )}
    </div>
  );
}
