"use client";

import Link from "next/link";
import { useState } from "react";
import { FAMILIES, ROLES } from "@/lib/roles";
import type { Family } from "@/lib/types";
import { Stepper } from "@/components/ui";

export default function Home() {
  const [family, setFamily] = useState<Family>("tech");
  const roles = ROLES.filter((r) => r.family === family);

  return (
    <div>
      <section className="mb-10">
        <h1 className="text-5xl font-semibold tracking-tight sm:text-7xl">
          Talent <span className="bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">Lens</span>
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Upload your LinkedIn applications, let AI screen them against your job description, then make the final
          shortlist or reject call yourself.
        </p>
      </section>

      <Stepper current={0} />

      <h2 className="mb-3 text-sm font-medium uppercase tracking-wider text-muted">Choose a job family</h2>
      <div role="tablist" className="mb-6 inline-flex rounded-xl border border-line bg-panel p-1">
        {FAMILIES.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={family === f.id}
            onClick={() => setFamily(f.id)}
            className={`rounded-lg px-6 py-2 text-sm font-medium transition ${
              family === f.id ? "bg-gradient-to-r from-accent to-accent2 text-bg" : "text-muted hover:text-ink"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <h2 className="mb-3 text-sm font-medium uppercase tracking-wider text-muted">Pick a role to screen for</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {roles.map((r) => (
          <Link
            key={r.slug}
            href={`/role/${r.slug}`}
            className="group rounded-2xl border border-line bg-panel shadow-sm p-6 transition hover:-translate-y-0.5 hover:border-accent/60"
          >
            <div className="text-xl font-semibold">{r.name}</div>
            <div className="mt-6 text-sm text-accent opacity-80 group-hover:opacity-100">Start screening →</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
