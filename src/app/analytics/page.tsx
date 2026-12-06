"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Strength } from "@/lib/types";
import { Card, inputCls } from "@/components/ui";

interface Row {
  job_id: string;
  file_name: string;
  email: string | null;
  score: number;
  strength: Strength;
  status: "done" | "error";
  ai_recommended: boolean;
  disqualified: boolean;
  skills: string[];
  missing: string[];
  word_count: number | null;
  created_at: string;
  jobs: { role: string; title: string };
}

// A resume under this many words rarely gives a screener enough to judge.
const THIN_WORDS = 150;

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const ext = (n: string) => n.split(".").pop()?.toLowerCase() ?? "other";

function tally(lists: string[][], top: number) {
  const m = new Map<string, { label: string; n: number }>();
  for (const l of lists)
    for (const raw of new Set(l.map((x) => x.trim()).filter(Boolean))) {
      const k = raw.toLowerCase();
      const cur = m.get(k);
      if (cur) cur.n += 1;
      else m.set(k, { label: raw, n: 1 });
    }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, top);
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel px-4 py-3 shadow-sm">
      <div className="text-2xl font-semibold text-accent">{value}</div>
      <div className="text-xs text-muted">{label}</div>
      {hint && <div className="mt-1 text-xs text-muted/80">{hint}</div>}
    </div>
  );
}

function Bars({ items, empty }: { items: { label: string; n: number }[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  const max = Math.max(...items.map((i) => i.n));
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.label} className="text-sm">
          <div className="mb-0.5 flex justify-between gap-3">
            <span className="truncate">{i.label}</span>
            <span className="text-muted">{i.n}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-panel2">
            <div className="h-full rounded-full bg-accent/70" style={{ width: `${(i.n / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function AnalyticsPage() {
  const params = useSearchParams();
  const [scope, setScope] = useState(params.get("job") ?? "all");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("candidates")
      .select(
        "job_id, file_name, email, score, strength, status, ai_recommended, disqualified, skills, missing, word_count, created_at, jobs!inner(role, title)",
      )
      .order("created_at", { ascending: false })
      .limit(2000)
      .then(({ data, error: e }) => {
        if (e) setError(e.message);
        setRows((data as unknown as Row[]) ?? []);
        setLoading(false);
      });
  }, []);

  const jobs = useMemo(() => {
    const m = new Map<string, { id: string; label: string }>();
    for (const r of rows) if (!m.has(r.job_id)) m.set(r.job_id, { id: r.job_id, label: `${r.jobs.title} · ${r.jobs.role}` });
    return [...m.values()];
  }, [rows]);

  const data = scope === "all" ? rows : rows.filter((r) => r.job_id === scope);
  const done = data.filter((r) => r.status === "done");

  const stats = useMemo(() => {
    const n = data.length;
    const buckets = Array.from({ length: 10 }, (_, i) => ({ from: i * 10, n: 0 }));
    for (const r of done) buckets[Math.min(9, Math.floor(r.score / 10))].n += 1;

    const tiers = {
      strong: done.filter((r) => r.strength === "strong").length,
      moderate: done.filter((r) => r.strength === "moderate").length,
      weak: done.filter((r) => r.strength === "weak").length,
      unreadable: n - done.length,
    };

    const fmt = new Map<string, { total: number; bad: number }>();
    for (const r of data) {
      const e = ext(r.file_name);
      const cur = fmt.get(e) ?? { total: 0, bad: 0 };
      cur.total += 1;
      if (r.status === "error") cur.bad += 1;
      fmt.set(e, cur);
    }

    const withWords = data.filter((r) => r.word_count !== null && r.status === "done");
    const avgWords = withWords.length ? Math.round(withWords.reduce((s, r) => s + (r.word_count ?? 0), 0) / withWords.length) : 0;
    const thin = withWords.filter((r) => (r.word_count ?? 0) < THIN_WORDS).length;

    const byRole = new Map<string, { n: number; sum: number; strong: number }>();
    for (const r of done) {
      const cur = byRole.get(r.jobs.role) ?? { n: 0, sum: 0, strong: 0 };
      cur.n += 1;
      cur.sum += r.score;
      if (r.strength === "strong") cur.strong += 1;
      byRole.set(r.jobs.role, cur);
    }

    return {
      n,
      avg: done.length ? Math.round(done.reduce((s, r) => s + r.score, 0) / done.length) : 0,
      buckets,
      tiers,
      fmt: [...fmt.entries()].sort((a, b) => b[1].total - a[1].total),
      avgWords,
      thin,
      withWords: withWords.length,
      withEmail: done.filter((r) => r.email).length,
      disq: done.filter((r) => r.disqualified).length,
      rec: done.filter((r) => r.ai_recommended).length,
      gaps: tally(done.map((r) => r.missing), 8),
      skills: tally(done.map((r) => r.skills), 10),
      byRole: [...byRole.entries()].sort((a, b) => b[1].n - a[1].n),
    };
  }, [data, done]);

  const maxBucket = Math.max(1, ...stats.buckets.map((b) => b.n));
  const tierDefs: { key: keyof typeof stats.tiers; label: string; cls: string }[] = [
    { key: "strong", label: "Strong", cls: "bg-good" },
    { key: "moderate", label: "Moderate", cls: "bg-warn" },
    { key: "weak", label: "Weak", cls: "bg-bad" },
    { key: "unreadable", label: "Unreadable", cls: "bg-muted/50" },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Resume pool insights</h1>
          <p className="mt-1 text-muted">How good are the resumes reaching the tool? Based on the AI screening of each one.</p>
        </div>
        <div className="w-full sm:w-80">
          <label className="mb-1 block text-xs text-muted">Scope</label>
          <select className={inputCls} value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="all">All screenings</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="mb-4 rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>}
      {!loading && stats.n === 0 && (
        <Card>
          <p className="text-muted">No resumes screened yet. Insights appear after your first batch.</p>
          <Link href="/" className="mt-2 inline-block text-accent">
            Start a screening →
          </Link>
        </Card>
      )}

      {stats.n > 0 && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Kpi label="Resumes received" value={String(stats.n)} />
            <Kpi label="Average AI score" value={String(stats.avg)} hint="out of 100" />
            <Kpi label="Strong profiles" value={`${pct(stats.tiers.strong, stats.n)}%`} hint={`${stats.tiers.strong} of ${stats.n}`} />
            <Kpi label="AI recommended" value={`${pct(stats.rec, done.length)}%`} hint={`${stats.rec} of ${done.length}`} />
            <Kpi
              label="Unreadable files"
              value={`${pct(stats.tiers.unreadable, stats.n)}%`}
              hint="scanned/image-only or corrupt"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-1 font-semibold">Score distribution</h2>
              <p className="mb-4 text-xs text-muted">Number of resumes in each 10-point band.</p>
              <div className="flex h-40 items-end gap-1.5">
                {stats.buckets.map((b) => {
                  const tone = b.from >= 70 ? "bg-good" : b.from >= 50 ? "bg-warn" : "bg-bad";
                  return (
                    <div key={b.from} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-xs text-muted">{b.n || ""}</span>
                      <div className={`w-full rounded-t ${tone}`} style={{ height: `${(b.n / maxBucket) * 100}%`, minHeight: b.n ? 4 : 0 }} />
                    </div>
                  );
                })}
              </div>
              <div className="mt-1 flex gap-1.5 text-center text-[10px] text-muted">
                {stats.buckets.map((b) => (
                  <span key={b.from} className="flex-1">
                    {b.from}
                  </span>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="mb-1 font-semibold">Quality mix</h2>
              <p className="mb-4 text-xs text-muted">Strong ≥ 75, moderate 50–74, weak below 50.</p>
              <div className="flex h-5 overflow-hidden rounded-full bg-panel2">
                {tierDefs.map((t) => (
                  <div key={t.key} className={t.cls} style={{ width: `${pct(stats.tiers[t.key], stats.n)}%` }} title={`${t.label}: ${stats.tiers[t.key]}`} />
                ))}
              </div>
              <ul className="mt-4 grid grid-cols-2 gap-2 text-sm">
                {tierDefs.map((t) => (
                  <li key={t.key} className="flex items-center gap-2">
                    <span className={`h-3 w-3 rounded-sm ${t.cls}`} />
                    <span>{t.label}</span>
                    <span className="ml-auto text-muted">
                      {stats.tiers[t.key]} · {pct(stats.tiers[t.key], stats.n)}%
                    </span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <h2 className="mb-1 font-semibold">Resume completeness</h2>
              <p className="mb-4 text-xs text-muted">Signals that a resume gives screeners enough to work with.</p>
              <ul className="space-y-3 text-sm">
                <li className="flex justify-between">
                  <span>Average length</span>
                  <span className="text-muted">{stats.withWords ? `${stats.avgWords} words` : "n/a"}</span>
                </li>
                <li className="flex justify-between">
                  <span>Thin resumes (under {THIN_WORDS} words)</span>
                  <span className="text-muted">{stats.withWords ? `${stats.thin} · ${pct(stats.thin, stats.withWords)}%` : "n/a"}</span>
                </li>
                <li className="flex justify-between">
                  <span>Contact email found</span>
                  <span className="text-muted">
                    {stats.withEmail} · {pct(stats.withEmail, done.length)}%
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>Hit a disqualifier</span>
                  <span className="text-muted">
                    {stats.disq} · {pct(stats.disq, done.length)}%
                  </span>
                </li>
              </ul>
            </Card>

            <Card>
              <h2 className="mb-1 font-semibold">File formats</h2>
              <p className="mb-4 text-xs text-muted">What was uploaded, and how many could not be read.</p>
              <ul className="space-y-2 text-sm">
                {stats.fmt.map(([f, v]) => (
                  <li key={f} className="flex items-center justify-between">
                    <span className="uppercase">{f}</span>
                    <span className="text-muted">
                      {v.total} file{v.total === 1 ? "" : "s"}{v.bad ? ` · ${v.bad} unreadable (${pct(v.bad, v.total)}%)` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <h2 className="mb-1 font-semibold">Most common gaps</h2>
              <p className="mb-4 text-xs text-muted">Must-haves candidates are missing most often.</p>
              <Bars items={stats.gaps} empty="No gaps recorded." />
            </Card>

            <Card>
              <h2 className="mb-1 font-semibold">Top skills in the pool</h2>
              <p className="mb-4 text-xs text-muted">Skills the AI found most often across resumes.</p>
              <Bars items={stats.skills} empty="No skills recorded." />
            </Card>
          </div>

          {scope === "all" && stats.byRole.length > 1 && (
            <Card>
              <h2 className="mb-3 font-semibold">By role</h2>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th className="pb-2 font-medium">Role</th>
                    <th className="pb-2 font-medium">Resumes</th>
                    <th className="pb-2 font-medium">Avg score</th>
                    <th className="pb-2 font-medium">Strong</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.byRole.map(([role, v]) => (
                    <tr key={role} className="border-t border-line">
                      <td className="py-2">{role}</td>
                      <td className="py-2">{v.n}</td>
                      <td className="py-2">{Math.round(v.sum / v.n)}</td>
                      <td className="py-2">{pct(v.strong, v.n)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
          <p className="text-xs text-muted">
            Scores come from AI screening against each job description, so they measure fit to the roles you screened for, not
            absolute resume quality.
          </p>
        </div>
      )}
    </div>
  );
}
