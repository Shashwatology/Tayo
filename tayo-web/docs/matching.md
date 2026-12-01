# How Tayo compares a résumé with a job

The comparison on this page runs in the browser, from rules. No model is called, and the résumé text does not leave the device. Research ranks employers' openings on the server from the target role and the names of the skills found, never from the résumé text. Claude's drafts are a separate, optional path ([ai.md](ai.md)).

The code is in `src/lib/studio/`:

| File | What it holds |
| --- | --- |
| `skills.ts` | The vocabulary: 185 skills, each with the ways it is written, and what a skill implies |
| `resume.ts` | Reading a résumé into name, contact line, jobs with employer and dates, bullets, education and the skills list |
| `matching.ts` | The comparison, the choice of evidence, the terms Tayo does not know, the notes on years, level, place and the right to work, and the résumé designer's starting fields |
| `tracks.ts` | The six fields of work, career paths, and what to practise for a role |
| `fit.ts`, `research.ts` | Ranking a board's openings against a target role and the résumé's skill names, on the server, for Research and the company sheet |
| `github.ts` | The evidence check: what GitHub shows about an account's commits in a repository |
| `model.ts` | Re-exports all of the above, so screens import from one place |

## The rules

1. **A spelling is a whole term.** `ux` is not found in "Linux", `java` not in "javascript". Names that are also ordinary words need the right letter case or a list around them: "Go", "R", "C", "Swift", "Excel", "Spark".
2. **A word that is only sometimes a skill needs a phrase.** "design APIs" is not a design skill, "usability testing" is user research and not software testing, "writing tests" is not writing, "caching strategy" is not strategy, "audit logs" is not audit.
3. **The posting is read literally. The résumé is credited with what its skills imply.** A posting that asks for FastAPI asks for FastAPI. A résumé that lists FastAPI has shown Python, APIs and backend work; PostgreSQL shows SQL.
4. **The employer's name is not a requirement.** "Quillstream Analytics" does not ask for analytics, and "Kirana Cloud" on a résumé is not cloud experience. Of a job's heading line only the title counts.
5. **The score is over what Tayo recognised, and it says so.** Terms that look like tools but are not in the vocabulary are listed as "not recognised" beside the score and are never counted in it.
6. **Evidence is work done.** Only bullets under a job or a project may be quoted in a letter, a path card, a citation or the guide. The name, the contact line, the summary and the skills list are never quoted as evidence. A bullet with a measured result ranks above one without. If no bullet shows what the posting asks for, nothing is quoted.
7. **Years and place are noted only when both sides state them**: "The posting asks for 6+ years. The dated jobs in your résumé add up to about 4."
8. **A level in the title is weighed only when the posting gives no number of years.** Tayo says which number it reads into the word: "senior" or "lead" as five years or more, "staff" or "principal" before a craft as eight. An entry-level title is pointed out to someone whose dated jobs add up to five years or more. These numbers are Tayo's reading, and the note says so.
9. **What a posting says about visas and the right to work is passed on as it is**: that the employer does not sponsor visas, that sponsorship is available, or that the right to work is asked for and where. If the résumé has a line on the matter ("Work authorisation: ..."), it is quoted beside it. Tayo does not decide whether the person may work there.

None of these notes changes the score.

## Known limits

- The vocabulary is a list. A tool that is not in it is reported as not recognised, not matched. Add it to `skills.ts` with its spellings.
- Reading a résumé relies on headings and layout. A résumé with unusual headings is still read, with less structure: its sentences become evidence and the designer's fields can all be edited.
- A level is read from the words of the job title, and the right to work from the sentences of the posting. A posting that says neither gets no note, and a country is named only when the posting names it.
- Matching is by named skills. It does not judge how deep the experience is.

## The regression test

`tests/engine.test.mjs` runs the reviewer's test of 29 November 2026 against `tests/fixtures/review.mjs`: one made-up backend CV and three made-up postings.

| Posting | Before | Now |
| --- | --- | --- |
| Senior Backend Engineer, Payments | 88%, with "Design" as the gap (from "design APIs") | 93%, the gap is CI/CD |
| Data Engineer (Spark, Kafka, Airflow, Snowflake, dbt) | 83%, only Tableau as a gap | 18%; Spark, Kafka, Airflow, Snowflake, dbt and Tableau are gaps; "Temporal" is listed as not recognised |
| Senior Product Designer | 20%, "usability testing" matched by "pytest" | 17%, only Linux matches |

The fixture is modelled on the reviewer's description, not his files, so his exact numbers will differ a little.

```powershell
node --test tests/engine.test.mjs
```
