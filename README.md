# Talent Lens

AI-assisted resume screening for recruiters. Pick a role, set the job description, upload the ZIP of LinkedIn applications, and let AI score every resume. You make the final shortlist / reject call.

## Journey

1. **Home** – choose a job family (Tech / Non-tech), then a role.
2. **Job description** – paste an existing JD, or have AI draft one. Edit the must-haves, good-to-haves and disqualifiers, then submit.
3. **Upload** – drop in a ZIP (PDF, DOCX, TXT resumes). Text is extracted in the browser.
4. **Results** – each candidate shows score, skills, strength badge and an AI-recommended flag. Click a candidate for the pop-up explaining why they fit or should be rejected. Shortlist / Reject, or open the full resume.

## Recruiter feedback ("Teach the AI")

In a candidate's pop-up the recruiter can rate the AI's score (too high / about right / too low) and add a short note. When a later batch is screened for the **same role**, up to 12 past examples go into the prompt as calibration: explicit ratings first, then shortlist/reject decisions that contradicted the AI's recommendation. The JD's must-haves and disqualifiers always take priority, and feedback about personal characteristics is ignored.

This is prompt-based calibration, not model fine-tuning. It improves with use but is bounded by the examples included, and feedback is shared by everyone using the app because there is no login yet.

## Top profile (optional)

On the JD step a recruiter can paste or upload a profile of an ideal hire. Each candidate then gets a separate **top-profile match** (0-100) with notes on what they share and where they differ, and results can be sorted by it. It never changes the main score, which stays based on the JD.

## Insights

`/analytics` covers all screenings or a single job, in pastel charts:

- **Headline:** top match, resumes screened, strong matches.
- **Talent pool distribution:** tech skills, experience distribution, relevant industry experience.
- **Diversity pool distribution:** variety of backgrounds (industries, education levels, locations). The tool deliberately does **not** infer gender, ethnicity, age or other protected traits from resumes.
- **Resume quality:** score distribution, quality mix, completeness, file formats, common gaps, by-role table.

Background fields (experience, industry, education, location) are only available for resumes screened after they were added. Scores measure fit to the screened roles, not absolute resume quality.

## Results view

Each candidate card leads with the evidence (matches, gaps, reasons) next to a soft score tile. The **Top 20%** filter shows the best fifth of readable resumes by AI score (at least one), and any filtered view can be exported to CSV.

## Stack

Next.js (App Router) · Tailwind · Supabase (Postgres) · OpenRouter (Gemini) · Vercel

## Setup

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

| Variable | Where it's used |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + server (Supabase publishable key) |
| `OPENROUTER_API_KEY` | **server only** – never exposed to the browser |
| `OPENROUTER_MODEL` | server, defaults to `google/gemini-3.7-flash` |

Database schema lives in `supabase/migrations`.

## Tuning

- Roles: `src/lib/roles.ts`
- Score thresholds (strong ≥ 75, AI recommended ≥ 70 with no disqualifier hit, disqualifier cap 35): `src/lib/scoring.ts`

## Known limitations (v1)

- **No login.** Anyone with the link can read and change all jobs and candidates (Supabase RLS allows the anonymous role). Add auth before using real candidate data.
- Resumes are shown as extracted text, not the original PDF layout.
- Scanned / image-only PDFs have no text layer and are flagged as unreadable.
