"use client";

import { ReactNode, useEffect } from "react";
import type { Strength } from "@/lib/types";

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-accent to-accent2 px-5 py-2.5 text-sm font-semibold text-bg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-panel px-4 py-2 text-sm font-medium text-ink transition hover:border-accent/60 hover:text-accent disabled:cursor-not-allowed disabled:opacity-40";
export const inputCls =
  "w-full rounded-lg border border-line bg-panel2 px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none transition focus:border-accent";

const STEPS = ["Role", "Job description", "Upload", "Results"];

export function Stepper({ current }: { current: 0 | 1 | 2 | 3 }) {
  return (
    <ol className="mb-8 flex flex-wrap items-center gap-2 text-sm">
      {STEPS.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span
            className={`grid h-6 w-6 place-items-center rounded-full text-xs font-semibold ${
              i < current
                ? "bg-accent/20 text-accent"
                : i === current
                  ? "bg-accent text-bg"
                  : "bg-panel2 text-muted"
            }`}
          >
            {i < current ? "✓" : i + 1}
          </span>
          <span className={i === current ? "font-medium text-ink" : "text-muted"}>{s}</span>
          {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-line" />}
        </li>
      ))}
    </ol>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-panel p-6 shadow-sm ${className}`}>{children}</div>
  );
}

export function Chip({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "bad" }) {
  const t =
    tone === "good"
      ? "border-good/30 bg-good/10 text-good"
      : tone === "bad"
        ? "border-bad/30 bg-bad/10 text-bad"
        : "border-line bg-panel2 text-muted";
  return <span className={`rounded-md border px-2 py-0.5 text-xs ${t}`}>{children}</span>;
}

export function StrengthBadge({ strength }: { strength: Strength }) {
  const map = {
    strong: "border-good/40 bg-good/10 text-good",
    moderate: "border-warn/40 bg-warn/10 text-warn",
    weak: "border-bad/40 bg-bad/10 text-bad",
  } as const;
  const label = { strong: "Strong profile", moderate: "Moderate profile", weak: "Weak profile" }[strength];
  return <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${map[strength]}`}>{label}</span>;
}

export function ScoreRing({ score, size = 56 }: { score: number; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const color = score >= 75 ? "var(--good)" : score >= 50 ? "var(--warn)" : "var(--bad)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth="4" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * score) / 100}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-sm font-semibold">{score}</span>
    </div>
  );
}

export function Modal({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-panel p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function ListEditor({
  label,
  hint,
  items,
  onChange,
}: {
  label: string;
  hint: string;
  items: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <h3 className="font-medium">{label}</h3>
        <span className="text-xs text-muted">{hint}</span>
      </div>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="flex gap-2">
            <input
              className={inputCls}
              value={it}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
            />
            <button
              type="button"
              aria-label="Remove"
              className="rounded-lg border border-line px-3 text-muted hover:border-bad/50 hover:text-bad"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              ✕
            </button>
          </div>
        ))}
        <button type="button" className="text-sm text-accent hover:underline" onClick={() => onChange([...items, ""])}>
          + Add item
        </button>
      </div>
    </div>
  );
}
