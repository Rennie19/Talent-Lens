export type Family = "tech" | "non-tech";

export interface JD {
  title: string;
  summary: string;
  must_have: string[];
  good_to_have: string[];
  disqualifiers: string[];
}

export interface Job extends JD {
  benchmark_text: string | null;
  id: string;
  family: Family;
  role: string;
  created_at: string;
}

export type Strength = "strong" | "moderate" | "weak";
export type Decision = "pending" | "shortlisted" | "rejected";
export type FeedbackRating = "too_high" | "right" | "too_low";

export interface ScreenResult {
  name: string;
  email: string | null;
  score: number;
  skills: string[];
  matched: string[];
  missing: string[];
  fit_reasons: string[];
  concerns: string[];
  summary: string;
  disqualified: boolean;
  ai_recommended: boolean;
  strength: Strength;
  /** Similarity to the recruiter's optional top profile (0-100); null when no top profile was set. */
  benchmark_match: number | null;
  benchmark_notes: string[];
  /** Background facts used for pool analytics. Never demographic or protected traits. */
  experience_years: number | null;
  industries: string[];
  relevant_industry: boolean | null;
  education_level: string | null;
  location: string | null;
}

export interface Candidate extends ScreenResult {
  id: string;
  job_id: string;
  file_name: string;
  file_path: string | null;
  resume_text: string;
  word_count: number | null;
  decision: Decision;
  feedback_rating: FeedbackRating | null;
  feedback_note: string | null;
  feedback_at: string | null;
  status: "done" | "error";
  error: string | null;
  created_at: string;
}
