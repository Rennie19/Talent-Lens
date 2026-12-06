"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { roleBySlug } from "@/lib/roles";
import { supabase } from "@/lib/supabase";
import type { JD } from "@/lib/types";
import { btnGhost, btnPrimary, Card, inputCls, ListEditor, Stepper } from "@/components/ui";

type Mode = "choose" | "paste" | "ai" | "edit";

async function callJd(payload: Record<string, string>): Promise<JD> {
  const res = await fetch("/api/jd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data as JD;
}

export default function RolePage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const role = roleBySlug(slug);

  const [mode, setMode] = useState<Mode>("choose");
  const [pasted, setPasted] = useState("");
  const [notes, setNotes] = useState("");
  const [jd, setJd] = useState<JD>({ title: "", summary: "", must_have: [], good_to_have: [], disqualifiers: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!role) {
    return (
      <Card>
        <p>Unknown role.</p>
        <Link href="/" className="text-accent">
          ← Back to roles
        </Link>
      </Card>
    );
  }

  async function run(payload: Record<string, string>) {
    setBusy(true);
    setError("");
    try {
      setJd(await callJd(payload));
      setMode("edit");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!role) return;
    const clean = (l: string[]) => l.map((x) => x.trim()).filter(Boolean);
    if (!jd.title.trim() || clean(jd.must_have).length === 0) {
      setError("Add a title and at least one must-have requirement.");
      return;
    }
    setBusy(true);
    setError("");
    const { data, error: dbErr } = await supabase
      .from("jobs")
      .insert({
        family: role.family,
        role: role.name,
        title: jd.title.trim(),
        summary: jd.summary.trim(),
        must_have: clean(jd.must_have),
        good_to_have: clean(jd.good_to_have),
        disqualifiers: clean(jd.disqualifiers),
      })
      .select("id")
      .single();
    if (dbErr || !data) {
      setError(dbErr?.message || "Could not save the job description.");
      setBusy(false);
      return;
    }
    router.push(`/jobs/${data.id}/upload`);
  }

  return (
    <div>
      <Stepper current={1} />
      <Link href="/" className="text-sm text-muted hover:text-accent">
        ← All roles
      </Link>
      <h1 className="mb-1 mt-2 text-3xl font-semibold tracking-tight">{role.name}</h1>
      <p className="mb-8 text-muted">Set up the job description the AI will screen every resume against.</p>

      {mode === "choose" && (
        <div className="grid gap-4 md:grid-cols-2">
          <button onClick={() => setMode("paste")} className="text-left">
            <Card className="h-full transition hover:border-accent/60">
              <div className="mb-2 text-lg font-semibold">Insert a JD</div>
              <p className="text-sm text-muted">
                Paste a job description you already have. AI splits it into must-haves, good-to-haves and
                disqualifiers for you to review.
              </p>
            </Card>
          </button>
          <button onClick={() => setMode("ai")} className="text-left">
            <Card className="h-full transition hover:border-accent/60">
              <div className="mb-2 text-lg font-semibold">Create a new JD with AI</div>
              <p className="text-sm text-muted">
                AI drafts a JD for {role.name}. You then edit every line before submitting.
              </p>
            </Card>
          </button>
        </div>
      )}

      {mode === "paste" && (
        <Card>
          <h2 className="mb-3 font-semibold">Paste your job description</h2>
          <textarea
            className={`${inputCls} h-64`}
            placeholder="Paste the full JD here…"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <div className="mt-4 flex gap-3">
            <button className={btnGhost} onClick={() => setMode("choose")}>
              Back
            </button>
            <button className={btnPrimary} disabled={busy || pasted.trim().length < 30} onClick={() => run({ mode: "parse", text: pasted })}>
              {busy ? "Reading JD…" : "Continue"}
            </button>
          </div>
        </Card>
      )}

      {mode === "ai" && (
        <Card>
          <h2 className="mb-1 font-semibold">Anything the AI should know? (optional)</h2>
          <p className="mb-3 text-sm text-muted">For example seniority, tech stack, team, location or must-have certifications.</p>
          <textarea className={`${inputCls} h-32`} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="mt-4 flex gap-3">
            <button className={btnGhost} onClick={() => setMode("choose")}>
              Back
            </button>
            <button className={btnPrimary} disabled={busy} onClick={() => run({ mode: "generate", role: role.name, family: role.family, notes })}>
              {busy ? "Drafting JD…" : "Generate JD"}
            </button>
          </div>
        </Card>
      )}

      {mode === "edit" && (
        <Card className="space-y-6">
          <div>
            <label className="mb-1 block text-sm font-medium">Job title</label>
            <input className={inputCls} value={jd.title} onChange={(e) => setJd({ ...jd, title: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Summary</label>
            <textarea className={`${inputCls} h-24`} value={jd.summary} onChange={(e) => setJd({ ...jd, summary: e.target.value })} />
          </div>
          <ListEditor label="Must-haves" hint="Carries most of the score" items={jd.must_have} onChange={(must_have) => setJd({ ...jd, must_have })} />
          <ListEditor label="Good-to-haves" hint="Bonus points" items={jd.good_to_have} onChange={(good_to_have) => setJd({ ...jd, good_to_have })} />
          <ListEditor label="Disqualifiers" hint="Hard knock-outs" items={jd.disqualifiers} onChange={(disqualifiers) => setJd({ ...jd, disqualifiers })} />
          <div className="flex gap-3 border-t border-line pt-5">
            <button className={btnGhost} onClick={() => setMode("choose")}>
              Start over
            </button>
            <button className={btnPrimary} disabled={busy} onClick={submit}>
              {busy ? "Saving…" : "Submit JD & continue"}
            </button>
          </div>
        </Card>
      )}

      {error && <p className="mt-4 rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>}
    </div>
  );
}
