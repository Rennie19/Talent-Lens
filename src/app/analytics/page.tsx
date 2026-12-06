"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Strength } from "@/lib/types";
import { Card, inputCls } from "@/components/ui";

interface Row {
  id: string;
  job_id: string;
  name: string;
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
  experience_years: number | null;
  industries: string[];
  relevant_industry: boolean | null;
  education_level: string | null;
  location: string | null;
  jobs: { role: string; title: string };
}

// A resume under this many words rarely gives a screener enough to judge.
const THIN_WORDS = 150;

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const ext = (n: string) => n.split(".").pop()?.toLowerCase() ?? "other";
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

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

const BANDS = [
  { label: "0–1 yr", min: 0, max: 1 },
  { label: "2–3 yrs", min: 2, max: 3 },
  { label: "4–5 yrs", min: 4, max: 5 },
  { label: "6–8 yrs", min: 6, max: 8 },
  { label: "9–12 yrs", min: 9, max: 12 },
  { label: "13+ yrs", min: 13, max: 99 },
];

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold">{title}</h2>
      {hint && <p className="mb-4 mt-1 text-sm text-muted">{hint}</p>}
      {!hint && <div className="mb-4" />}
      {children}
    </section>
  );
}

function Headline({ label, value, sub, tint }: { label: string; value: ReactNode; sub: ReactNode; tint: string }) {
  return (
    <div className={`rounded-2xl p-5 ${tint}`}>
      <div className="text-xs font-semibold uppercase tracking-wider text-ink/60">{label}</div>
      <div className="mt-2 text-3xl font-semibold text-ink">{value}</div>
      <div className="mt-1 text-sm text-ink/70">{sub}</div>
    </div>
  );
}

function Bars({ items, tone, empty }: { items: { label: string; n: number }[]; tone: string; empty: string }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  const max = Math.max(...items.map((i) => i.n));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label} className="text-sm">
          <div className="mb-1 flex justify-between gap-3">
            <span className="truncate">{i.label}</span>
            <span className="text-muted">{i.n}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-panel2">
            <div className={`h-full rounded-full ${tone}`} style={{ width: `${(i.n / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Stack({ parts }: { parts: { label: string; n: number; cls: string }[] }) {
  const total = parts.reduce((s, p) => s + p.n, 0);
  return (
    <>
      <div className="flex h-6 overflow-hidden rounded-full bg-panel2">
        {parts.map((p) => (
          <div key={p.label} className={p.cls} style={{ width: `${pct(p.n, total)}%` }} title={`${p.label}: ${p.n}`} />
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-2 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className={`h-3 w-3 rounded-sm ${p.cls}`} />
            <span>{p.label}</span>
            <span className="ml-auto text-muted">
              {p.n} · {pct(p.n, total)}%
            </span>
          </li>
        ))}
      </ul>
    </>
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
        "id, job_id, name, file_name, email, score, strength, status, ai_recommended, disqualified, skills, missing, word_count, experience_years, industries, relevant_industry, education_level, location, jobs!inner(role, title)",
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

  const data = useMemo(() => (scope === "all" ? rows : rows.filter((r) => r.job_id === scope)), [rows, scope]);
  const done = useMemo(() => data.filter((r) => r.status === "done"), [data]);

  const s = useMemo(() => {
    const n = data.length;
    const top = [...done].sort((a, b) => b.score - a.score)[0];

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

    const withWords = done.filter((r) => r.word_count !== null);
    const avgWords = withWords.length ? Math.round(withWords.reduce((a, r) => a + (r.word_count ?? 0), 0) / withWords.length) : 0;

    // Background fields exist only for resumes screened after they were introduced.
    const withExp = done.filter((r) => r.experience_years !== null);
    const expBands = BANDS.map((b) => ({
      label: b.label,
      n: withExp.filter((r) => (r.experience_years as number) >= b.min && (r.experience_years as number) <= b.max).length,
    }));
    const avgExp = withExp.length ? Math.round((withExp.reduce((a, r) => a + (r.experience_years as number), 0) / withExp.length) * 10) / 10 : 0;

    const industryAssessed = done.filter((r) => r.relevant_industry !== null);
    const relevant = industryAssessed.filter((r) => r.relevant_industry).length;

    const byRole = new Map<string, { n: number; sum: number; strong: number }>();
    for (const r of done) {
      const cur = byRole.get(r.jobs.role) ?? { n: 0, sum: 0, strong: 0 };
      cur.n += 1;
      cur.sum += r.score;
      if (r.strength === "strong") cur.strong += 1;
      byRole.set(r.jobs.role, cur);
    }

    const education = tally(done.filter((r) => r.education_level && r.education_level !== "Not stated").map((r) => [r.education_level as string]), 7);
    const locations = tally(done.filter((r) => r.location).map((r) => [(r.location as string).split(",")[0]]), 8);
    const industries = tally(done.map((r) => r.industries), 8);

    return {
      n,
      top,
      avg: done.length ? Math.round(done.reduce((a, r) => a + r.score, 0) / done.length) : 0,
      buckets,
      tiers,
      fmt: [...fmt.entries()].sort((a, b) => b[1].total - a[1].total),
      avgWords,
      thin: withWords.filter((r) => (r.word_count ?? 0) < THIN_WORDS).length,
      withWords: withWords.length,
      withEmail: done.filter((r) => r.email).length,
      disq: done.filter((r) => r.disqualified).length,
      gaps: tally(done.map((r) => r.missing), 8),
      skills: tally(done.map((r) => r.skills), 10),
      byRole: [...byRole.entries()].sort((a, b) => b[1].n - a[1].n),
      withExp: withExp.length,
      expBands,
      avgExp,
      industryAssessed: industryAssessed.length,
      relevant,
      education,
      locations,
      industries,
    };
  }, [data, done]);

  const maxBucket = Math.max(1, ...s.buckets.map((b) => b.n));
  const maxExp = Math.max(1, ...s.expBands.map((b) => b.n));
  const tierTone = (from: number) => (from >= 70 ? "bg-p-mint" : from >= 50 ? "bg-p-peach" : "bg-p-rose");

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Talent pool analytics</h1>
          <p className="mt-1 text-muted">What the resumes reaching the tool look like, based on the AI screening of each one.</p>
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
      {!loading && s.n === 0 && (
        <Card>
          <p className="text-muted">No resumes screened yet. Analytics appear after your first batch.</p>
          <Link href="/" className="mt-2 inline-block text-accent">
            Start a screening →
          </Link>
        </Card>
      )}

      {s.n > 0 && (
        <div className="space-y-10">
          <div className="grid gap-4 md:grid-cols-3">
            <Headline
              label="Top match"
              tint="bg-p-lav"
              value={s.top ? `${s.top.score}` : "–"}
              sub={s.top ? `${s.top.name}${scope === "all" ? ` · ${s.top.jobs.role}` : ""}` : "No readable resumes yet"}
            />
            <Headline label="Resumes screened" tint="bg-p-sky" value={s.n} sub={`${done.length} readable · average score ${s.avg}`} />
            <Headline
              label="Strong matches"
              tint="bg-p-mint"
              value={s.tiers.strong}
              sub={`${pct(s.tiers.strong, s.n)}% of resumes scored 75 or above`}
            />
          </div>

          <Section title="Talent pool distribution" hint="Who is in the pool: skills, experience and industry background.">
            <div className="grid gap-6 lg:grid-cols-3">
              <Card>
                <h3 className="font-semibold">Tech skills</h3>
                <p className="mb-4 text-xs text-muted">Skills the AI found most often.</p>
                <Bars items={s.skills} tone="bg-p-sky" empty="No skills recorded." />
              </Card>

              <Card>
                <h3 className="font-semibold">Experience distribution</h3>
                <p className="mb-4 text-xs text-muted">
                  {s.withExp ? `Years of experience · average ${s.avgExp} · ${s.withExp} of ${done.length} resumes` : "Years of professional experience"}
                </p>
                {s.withExp === 0 ? (
                  <p className="text-sm text-muted">Appears for resumes screened from now on.</p>
                ) : (
                  <>
                    <div className="flex h-36 items-end gap-2">
                      {s.expBands.map((b) => (
                        <div key={b.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                          <span className="text-xs text-muted">{b.n || ""}</span>
                          <div className="w-full rounded-t bg-p-lav" style={{ height: `${(b.n / maxExp) * 100}%`, minHeight: b.n ? 4 : 0 }} />
                        </div>
                      ))}
                    </div>
                    <div className="mt-1 flex gap-2 text-center text-[10px] text-muted">
                      {s.expBands.map((b) => (
                        <span key={b.label} className="flex-1">
                          {b.label}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </Card>

              <Card>
                <h3 className="font-semibold">Relevant industry experience</h3>
                <p className="mb-4 text-xs text-muted">Candidates who have worked in a domain relevant to the role.</p>
                {s.industryAssessed === 0 ? (
                  <p className="text-sm text-muted">Appears for resumes screened from now on, when the JD names a domain.</p>
                ) : (
                  <>
                    <div className="mb-4 text-4xl font-semibold">{pct(s.relevant, s.industryAssessed)}%</div>
                    <Stack
                      parts={[
                        { label: "Relevant", n: s.relevant, cls: "bg-p-mint" },
                        { label: "Not relevant", n: s.industryAssessed - s.relevant, cls: "bg-p-sand" },
                      ]}
                    />
                  </>
                )}
              </Card>
            </div>
          </Section>

          <Section
            title="Diversity pool distribution"
            hint="Variety of backgrounds in the pool: industries, education and locations. Talent Lens does not infer gender, ethnicity, age or other protected traits from resumes."
          >
            <div className="grid gap-6 lg:grid-cols-3">
              <Card>
                <h3 className="font-semibold">Industry backgrounds</h3>
                <p className="mb-4 text-xs text-muted">Top {s.industries.length} industries in the pool</p>
                <Bars items={s.industries} tone="bg-p-peach" empty="Appears for resumes screened from now on." />
              </Card>
              <Card>
                <h3 className="font-semibold">Education levels</h3>
                <p className="mb-4 text-xs text-muted">Highest level stated on the resume.</p>
                <Bars items={s.education} tone="bg-p-lav" empty="Appears for resumes screened from now on." />
              </Card>
              <Card>
                <h3 className="font-semibold">Locations</h3>
                <p className="mb-4 text-xs text-muted">City or country as written on the resume.</p>
                <Bars items={s.locations} tone="bg-p-sky" empty="Appears for resumes screened from now on." />
              </Card>
            </div>
          </Section>

          <Section title="Resume quality" hint="How readable and complete the resumes are.">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <h3 className="font-semibold">Score distribution</h3>
                <p className="mb-4 text-xs text-muted">Number of resumes in each 10-point band.</p>
                <div className="flex h-36 items-end gap-1.5">
                  {s.buckets.map((b) => (
                    <div key={b.from} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-xs text-muted">{b.n || ""}</span>
                      <div className={`w-full rounded-t ${tierTone(b.from)}`} style={{ height: `${(b.n / maxBucket) * 100}%`, minHeight: b.n ? 4 : 0 }} />
                    </div>
                  ))}
                </div>
                <div className="mt-1 flex gap-1.5 text-center text-[10px] text-muted">
                  {s.buckets.map((b) => (
                    <span key={b.from} className="flex-1">
                      {b.from}
                    </span>
                  ))}
                </div>
              </Card>

              <Card>
                <h3 className="font-semibold">Quality mix</h3>
                <p className="mb-4 text-xs text-muted">Strong 75+, moderate 50–74, weak below 50.</p>
                <Stack
                  parts={[
                    { label: "Strong", n: s.tiers.strong, cls: "bg-p-mint" },
                    { label: "Moderate", n: s.tiers.moderate, cls: "bg-p-peach" },
                    { label: "Weak", n: s.tiers.weak, cls: "bg-p-rose" },
                    { label: "Unreadable", n: s.tiers.unreadable, cls: "bg-p-sand" },
                  ]}
                />
              </Card>

              <Card>
                <h3 className="font-semibold">Completeness</h3>
                <p className="mb-4 text-xs text-muted">Signals that a resume gives screeners enough to work with.</p>
                <ul className="space-y-3 text-sm">
                  <li className="flex justify-between">
                    <span>Average length</span>
                    <span className="text-muted">{s.withWords ? `${s.avgWords} words` : "n/a"}</span>
                  </li>
                  <li className="flex justify-between">
                    <span>Thin resumes (under {THIN_WORDS} words)</span>
                    <span className="text-muted">{s.withWords ? `${s.thin} · ${pct(s.thin, s.withWords)}%` : "n/a"}</span>
                  </li>
                  <li className="flex justify-between">
                    <span>Contact email found</span>
                    <span className="text-muted">
                      {s.withEmail} · {pct(s.withEmail, done.length)}%
                    </span>
                  </li>
                  <li className="flex justify-between">
                    <span>Hit a disqualifier</span>
                    <span className="text-muted">
                      {s.disq} · {pct(s.disq, done.length)}%
                    </span>
                  </li>
                </ul>
              </Card>

              <Card>
                <h3 className="font-semibold">File formats</h3>
                <p className="mb-4 text-xs text-muted">What was uploaded, and how many could not be read.</p>
                <ul className="space-y-2 text-sm">
                  {s.fmt.map(([f, v]) => (
                    <li key={f} className="flex items-center justify-between">
                      <span className="uppercase">{f}</span>
                      <span className="text-muted">
                        {plural(v.total, "file")}
                        {v.bad ? ` · ${v.bad} unreadable (${pct(v.bad, v.total)}%)` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="lg:col-span-2">
                <h3 className="font-semibold">Most common gaps</h3>
                <p className="mb-4 text-xs text-muted">Must-haves candidates are missing most often.</p>
                <Bars items={s.gaps} tone="bg-p-rose" empty="No gaps recorded." />
              </Card>
            </div>
          </Section>

          {scope === "all" && s.byRole.length > 1 && (
            <Card>
              <h3 className="mb-3 font-semibold">By role</h3>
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
                  {s.byRole.map(([role, v]) => (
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
            absolute resume quality. Background details come from what each resume states and may be incomplete.
          </p>
        </div>
      )}
    </div>
  );
}
