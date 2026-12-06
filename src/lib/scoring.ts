import type { Strength } from "./types";

// Single place to tune what "strong", "weak" and "AI recommended" mean.
export const STRONG_MIN = 75;
export const MODERATE_MIN = 50;
export const RECOMMEND_MIN = 70;
export const DISQUALIFIED_MAX_SCORE = 35;

export const strengthFor = (score: number): Strength =>
  score >= STRONG_MIN ? "strong" : score >= MODERATE_MIN ? "moderate" : "weak";

export const isRecommended = (score: number, disqualified: boolean) =>
  !disqualified && score >= RECOMMEND_MIN;
