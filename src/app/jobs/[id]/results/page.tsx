"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { loadCalibration } from "@/lib/calibration";
import type { Candidate, Decision, FeedbackRating, Job } from "@/lib/types";
import { btnGhost, btnPrimary, Card, Chip, inputCls, Modal, ScoreRing, StrengthBadge, Stepper } from "@/components/ui";

const RATINGS: { id: FeedbackRating; label: string }[] = [
  { id: "too_high", label: "Score too high" },
  { id: "right", label: "About right" },
  { id: "too_low", label: "Score too low" },
];

function FeedbackBox({
  c,
  onSave,
}: {
  c: Candidate;
  onSave: (c: Candidate, rating: FeedbackRating, note: string) => Promise<void>;
}) {
  const [rating, setRating] = useState<FeedbackRating | null>(c.feedback_rating);
  const [note, setNote] = useState(c.feedback_note ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(!!c.feedback_rating);
  const dirty = rating !== c.feedback_rating || note.trim() !== (c.feedback_note ?? "");

  return (
    <section className="rounded-xl border border-accent/30 bg-accent/5 p-4">
      <h3 className="text-sm font-semibold">Teach the AI</h3>
      <p className="mb-3 text-xs text-muted">
        How did the AI do on this candidate? Your feedback is used to calibrate future screenings for this role. Please
        keep notes about skills and experience only, not personal characteristics.
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        {RATINGS.map((r) => (
          <button
            key={r.id}
            onClick={() => {
              setRating(r.id);
              setSaved(false);
            }}
            className={`rounded-full border px-3 py-1 text-sm transition ${
              rating === r.id ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:text-ink"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <textarea
        className={`${inputCls} h-20`}
        maxLength={400}
        placeholder="Optional: what should the AI weigh differently? e.g. “Hands-on FastAPI matters more than the degree.”"
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          setSaved(false);
        }}
      />
      <div className="mt-3 flex items-center gap-3">
        <button
          className={btnPrimary}
          disabled={!rating || saving || !dirty}
          onClick={async () => {
            if (!rating) return;
            setSaving(true);
            await onSave(c, rating, note.trim());
            setSaving(false);
            setSaved(true);
          }}
        >
          {saving ? "Saving…" : "Save feedback"}
        </button>
        {saved && !dirty && <span className="text-sm text-good">✓ Saved. Used from the next screening.</span>}
      </div>
    </section>
  );
}

type Filter = "all" | "recommended" | "strong" | "weak" | "shortlisted" | "rejected";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "recommended", label: "AI recommended" },
  { id: "strong", label: "Strong" },
  { id: "weak", label: "Weak" },
  { id: "shortlisted", label: "Shortlisted" },
  { id: "rejected", label: "Rejected" },
];

function DecisionButtons({ c, onSet }: { c: Candidate; onSet: (c: Candidate, d: Decision) => void }) {
  const base = "rounded-lg border px-3 py-1.5 text-sm font-medium transition";
  return (
    <div className="flex gap-2">
      <button
        onClick={() => onSet(c, c.decision === "shortlisted" ? "pending" : "shortlisted")}
        className={`${base} ${
          c.decision === "shortlisted" ? "border-good bg-good/20 text-good" : "border-line text-ink hover:border-good/60 hover:text-good"
        }`}
      >
        {c.decision === "shortlisted" ? "✓ Shortlisted" : "Shortlist"}
      </button>
      <button
        onClick={() => onSet(c, c.decision === "rejected" ? "pending" : "rejected")}
        className={`${base} ${
          c.decision === "rejected" ? "border-bad bg-bad/20 text-bad" : "border-line text-ink hover:border-bad/60 hover:text-bad"
        }`}
      >
        {c.decision === "rejected" ? "✕ Rejected" : "Reject"}
      </button>
    </div>
  );
}

function Bullets({ items, tone }: { items: string[]; tone: "good" | "bad" }) {
  if (!items.length) return <p className="text-sm text-muted">None noted.</p>;
  return (
    <ul className="space-y-1.5 text-sm">
      {items.map((x, i) => (
        <li key={i} className="flex gap-2">
          <span className={tone === "good" ? "text-good" : "text-bad"}>{tone === "good" ? "✓" : "!"}</span>
          <span>{x}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<Job | null>(null);
  const [cands, setCands] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<Candidate | null>(null);
  const [learned, setLearned] = useState<number | null>(null);
  const [sort, setSort] = useState<"score" | "top">("score");

  const refreshLearned = useCallback(async (role: string) => {
    setLearned((await loadCalibration(role)).total);
  }, []);

  useEffect(() => {
    (async () => {
      const [j, c] = await Promise.all([
        supabase.from("jobs").select("*").eq("id", id).single(),
        supabase.from("candidates").select("*").eq("job_id", id).order("score", { ascending: false }),
      ]);
      if (j.error || c.error) setError((j.error || c.error)!.message);
      setJob((j.data as Job) ?? null);
      setCands((c.data as Candidate[]) ?? []);
      setLoading(false);
      if (j.data) refreshLearned((j.data as Job).role);
    })();
  }, [id, refreshLearned]);

  const saveFeedback = useCallback(
    async (c: Candidate, rating: FeedbackRating, note: string) => {
      const patch = { feedback_rating: rating, feedback_note: note || null, feedback_at: new Date().toISOString() };
      const { error: e } = await supabase.from("candidates").update(patch).eq("id", c.id);
      if (e) {
        setError(`Could not save feedback: ${e.message}`);
        return;
      }
      setCands((l) => l.map((x) => (x.id === c.id ? { ...x, ...patch } : x)));
      setOpen((o) => (o && o.id === c.id ? { ...o, ...patch } : o));
      if (job) refreshLearned(job.role);
    },
    [job, refreshLearned],
  );

  const setDecision = useCallback(async (c: Candidate, decision: Decision) => {
    const prev = c.decision;
    const apply = (d: Decision) => {
      setCands((l) => l.map((x) => (x.id === c.id ? { ...x, decision: d } : x)));
      setOpen((o) => (o && o.id === c.id ? { ...o, decision: d } : o));
    };
    apply(decision);
    const { error: e } = await supabase.from("candidates").update({ decision }).eq("id", c.id);
    if (e) {
      apply(prev);
      setError(`Could not save decision: ${e.message}`);
    }
  }, []);

  const counts = useMemo(
    () => ({
      total: cands.length,
      rec: cands.filter((c) => c.ai_recommended).length,
      short: cands.filter((c) => c.decision === "shortlisted").length,
      rej: cands.filter((c) => c.decision === "rejected").length,
    }),
    [cands],
  );

  const hasTop = !!job?.benchmark_text;
  const ordered =
    sort === "top" && hasTop
      ? [...cands].sort((a, b) => (b.benchmark_match ?? -1) - (a.benchmark_match ?? -1))
      : cands;

  const shown = ordered.filter((c) => {
    switch (filter) {
      case "recommended":
        return c.ai_recommended;
      case "strong":
        return c.status === "done" && c.strength === "strong";
      case "weak":
        return c.status === "done" && c.strength === "weak";
      case "shortlisted":
        return c.decision === "shortlisted";
      case "rejected":
        return c.decision === "rejected";
      default:
        return true;
    }
  });

  return (
    <div>
      <Stepper current={3} />
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Screening results</h1>
        <Link href={`/analytics?job=${id}`} className={btnGhost}>
          📊 Pool insights
        </Link>
      </div>
      <p className="mb-6 text-muted">
        {job ? `${job.title} · ${job.role}` : loading ? "Loading…" : ""} — AI recommends, you decide.
      </p>

      {job && learned !== null && (
        <div className="mb-6 rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 text-sm">
          <span className="font-medium text-accent">AI calibration · {job.role}:</span>{" "}
          {learned > 0 ? (
            <span>
              {learned} recruiter signal{learned === 1 ? "" : "s"} (ratings and overrides) shape the next screenings for this
              role.
            </span>
          ) : (
            <span className="text-muted">
              not trained yet. Open a candidate and use “Teach the AI” to start refining the shortlisting.
            </span>
          )}
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Screened", counts.total],
          ["AI recommended", counts.rec],
          ["Shortlisted", counts.short],
          ["Rejected", counts.rej],
        ].map(([l, n]) => (
          <div key={l as string} className="rounded-xl border border-line bg-panel shadow-sm px-4 py-3">
            <div className="text-2xl font-semibold text-accent">{n}</div>
            <div className="text-xs text-muted">{l}</div>
          </div>
        ))}
      </div>

      {hasTop && (
        <div className="mb-4 flex items-center gap-2 text-sm">
          <span className="text-muted">Sort by</span>
          {(["score", "top"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={`rounded-full border px-3 py-1 transition ${
                sort === s ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:text-ink"
              }`}
            >
              {s === "score" ? "AI score" : "Top-profile match"}
            </button>
          ))}
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-full border px-4 py-1.5 text-sm transition ${
              filter === f.id ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:text-ink"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <p className="mb-4 rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>}
      {!loading && shown.length === 0 && (
        <Card>
          <p className="text-muted">No candidates match this filter.</p>
        </Card>
      )}

      <div className="space-y-3">
        {shown.map((c) => (
          <div
            key={c.id}
            className="flex flex-col gap-4 rounded-2xl border border-line bg-panel shadow-sm p-4 transition hover:border-accent/40 lg:flex-row lg:items-center"
          >
            <button className="flex flex-1 items-center gap-4 text-left" onClick={() => setOpen(c)}>
              {c.status === "done" ? <ScoreRing score={c.score} /> : <span className="grid h-14 w-14 place-items-center rounded-full bg-bad/10 text-bad">!</span>}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold">{c.name}</span>
                  {c.status === "done" && <StrengthBadge strength={c.strength} />}
                  {c.ai_recommended && (
                    <span className="rounded-full bg-gradient-to-r from-accent to-accent2 px-2.5 py-0.5 text-xs font-semibold text-bg">
                      ★ AI recommended
                    </span>
                  )}
                  {c.disqualified && <Chip tone="bad">Disqualifier hit</Chip>}
                  {c.benchmark_match !== null && <Chip tone="good">Top-profile match {c.benchmark_match}%</Chip>}
                </div>
                {c.status === "done" ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {c.skills.slice(0, 5).map((s) => (
                      <Chip key={s}>{s}</Chip>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-bad">{c.error}</p>
                )}
              </div>
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <DecisionButtons c={c} onSet={setDecision} />
              <Link href={`/jobs/${id}/resume/${c.id}`} className={btnGhost}>
                View resume
              </Link>
            </div>
          </div>
        ))}
      </div>

      {open && (
        <Modal onClose={() => setOpen(null)}>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              {open.status === "done" && <ScoreRing score={open.score} size={64} />}
              <div>
                <h2 className="text-xl font-semibold">{open.name}</h2>
                {open.email && <p className="text-sm text-muted">{open.email}</p>}
                <div className="mt-1 flex flex-wrap gap-2">
                  {open.status === "done" && <StrengthBadge strength={open.strength} />}
                  {open.ai_recommended && <Chip tone="good">AI recommended</Chip>}
                  {open.disqualified && <Chip tone="bad">Disqualifier hit</Chip>}
                </div>
              </div>
            </div>
            <button aria-label="Close" className="text-muted hover:text-ink" onClick={() => setOpen(null)}>
              ✕
            </button>
          </div>

          {open.status === "error" ? (
            <p className="text-sm text-bad">{open.error}</p>
          ) : (
            <div className="space-y-5">
              {open.summary && <p className="text-sm text-muted">{open.summary}</p>}
              <section>
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Why this is a fit</h3>
                <Bullets items={open.fit_reasons} tone="good" />
              </section>
              <section>
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Concerns / reasons to reject</h3>
                <Bullets items={open.concerns} tone="bad" />
              </section>
              {open.benchmark_match !== null && (
                <section className="rounded-xl border border-accent/30 bg-accent/5 p-4">
                  <h3 className="mb-2 text-sm font-semibold">
                    Compared with your top profile · <span className="text-accent">{open.benchmark_match}% match</span>
                  </h3>
                  {open.benchmark_notes.length ? (
                    <ul className="space-y-1.5 text-sm">
                      {open.benchmark_notes.map((n, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-accent">•</span>
                          <span>{n}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted">No comparison notes.</p>
                  )}
                </section>
              )}
              <section>
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Skills</h3>
                <div className="flex flex-wrap gap-1.5">
                  {open.skills.map((s) => (
                    <Chip key={s}>{s}</Chip>
                  ))}
                </div>
              </section>
              <div className="grid gap-4 sm:grid-cols-2">
                <section>
                  <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Matches the JD</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {open.matched.length ? open.matched.map((s) => <Chip key={s} tone="good">{s}</Chip>) : <span className="text-sm text-muted">None</span>}
                  </div>
                </section>
                <section>
                  <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Missing must-haves</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {open.missing.length ? open.missing.map((s) => <Chip key={s} tone="bad">{s}</Chip>) : <span className="text-sm text-muted">None</span>}
                  </div>
                </section>
              </div>
            </div>
          )}

          {open.status === "done" && (
            <div className="mt-5">
              <FeedbackBox key={open.id} c={open} onSave={saveFeedback} />
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <DecisionButtons c={open} onSet={setDecision} />
            <Link href={`/jobs/${id}/resume/${open.id}`} className={btnGhost}>
              View resume
            </Link>
          </div>
        </Modal>
      )}
    </div>
  );
}
