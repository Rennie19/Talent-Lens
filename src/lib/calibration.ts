import { supabase } from "./supabase";
import type { Decision, FeedbackRating } from "./types";

// A past candidate for the same role plus the recruiter's verdict. Resume text is
// deliberately left out: only the AI's own summary travels with the example.
export interface CalibrationExample {
  score: number;
  ai_recommended: boolean;
  decision: Decision;
  rating: FeedbackRating | null;
  note: string | null;
  summary: string;
  skills: string[];
}

const MAX_EXAMPLES = 12;
const MAX_WITH_FEEDBACK = 8;

interface Row {
  score: number;
  ai_recommended: boolean;
  decision: Decision;
  feedback_rating: FeedbackRating | null;
  feedback_note: string | null;
  summary: string;
  skills: string[];
}

/**
 * Loads what recruiters have taught the AI for this role (shared across all jobs for the role).
 * Explicit feedback comes first; then decisions that contradicted the AI's recommendation.
 */
export async function loadCalibration(role: string): Promise<{ examples: CalibrationExample[]; total: number }> {
  const { data, error } = await supabase
    .from("candidates")
    .select("score, ai_recommended, decision, feedback_rating, feedback_note, summary, skills, jobs!inner(role)")
    .eq("jobs.role", role)
    .eq("status", "done")
    .or("feedback_rating.not.is.null,decision.neq.pending")
    .order("created_at", { ascending: false })
    .limit(60);
  if (error || !data) return { examples: [], total: 0 };

  const rows = data as unknown as Row[];
  const explicit = rows.filter((r) => r.feedback_rating);
  const contradicted = rows.filter(
    (r) =>
      !r.feedback_rating &&
      ((r.decision === "shortlisted" && !r.ai_recommended) || (r.decision === "rejected" && r.ai_recommended)),
  );
  const picked = [...explicit.slice(0, MAX_WITH_FEEDBACK), ...contradicted].slice(0, MAX_EXAMPLES);

  return {
    total: explicit.length + contradicted.length,
    examples: picked.map((r) => ({
      score: r.score,
      ai_recommended: r.ai_recommended,
      decision: r.decision,
      rating: r.feedback_rating,
      note: r.feedback_note,
      summary: r.summary,
      skills: r.skills,
    })),
  };
}
