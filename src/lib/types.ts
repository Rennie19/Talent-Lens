export type Family = "tech" | "non-tech";

export interface JD {
  title: string;
  summary: string;
  must_have: string[];
  good_to_have: string[];
  disqualifiers: string[];
}

export interface Job extends JD {
  id: string;
  family: Family;
  role: string;
  created_at: string;
}

export type Strength = "strong" | "moderate" | "weak";
export type Decision = "pending" | "shortlisted" | "rejected";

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
}

export interface Candidate extends ScreenResult {
  id: string;
  job_id: string;
  file_name: string;
  file_path: string | null;
  resume_text: string;
  decision: Decision;
  status: "done" | "error";
  error: string | null;
  created_at: string;
}
