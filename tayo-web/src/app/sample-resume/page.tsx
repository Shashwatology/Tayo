import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { sampleResume as resume } from "@/components/handoff/sample";
import { PrintButton } from "./PrintButton";
import styles from "./sample.module.css";

export const metadata: Metadata = {
  title: "Aman Kumar’s sample résumé | Tayo",
  description:
    "Inspect a fictional student’s reviewed A4 résumé and run the two Python examples behind its project claims.",
};

export default function SampleResumePage() {
  return (
    <main className={styles.viewer}>
      <nav className={styles.toolbar} aria-label="Résumé viewer">
        <Link href="/" className={styles.home}>
          <Image src="/brand/tayo-mark.svg" alt="" width={25} height={25} />
          Back to Tayo
        </Link>
        <div className={styles.actions}>
          <a href="#evidence">View sources</a>
          <PrintButton />
        </div>
      </nav>

      <article className={styles.sheet} aria-labelledby="candidate">
        <header className={styles.header}>
          <p className={styles.eyebrow}>Student résumé</p>
          <h1 id="candidate">{resume.name}</h1>
          <p className={styles.role}>{resume.role}</p>
          <p className={styles.contact}>
            {resume.location}
            <span aria-hidden="true"> / </span>
            {resume.email}
          </p>
        </header>

        <section className={styles.section}>
          <h2>Profile</h2>
          <p>{resume.summary}</p>
        </section>
        <section className={styles.section}>
          <h2>Selected projects</h2>
          {resume.projects.map((project) => (
            <div className={styles.project} key={project.title}>
              <h3>{project.title}</h3>
              <p className={styles.meta}>{project.subtitle}</p>
              <ul>
                {project.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
        <section className={styles.section}>
          <h2>Education</h2>
          <div className={styles.education}>
            <h3>{resume.education}</h3>
            <span>{resume.years}</span>
          </div>
          <p className={styles.meta}>Final-year undergraduate</p>
        </section>
        <section className={styles.section}>
          <h2>Technical skills</h2>
          <p>{resume.skills.join("  ·  ")}</p>
        </section>
        <footer className={styles.footer}>
          Fictional student sample <span>Tayo Career Studio</span>
        </footer>
      </article>

      <section
        className={styles.evidence}
        id="evidence"
        aria-labelledby="sources-title"
      >
        <h2 id="sources-title">Behind the project lines</h2>
        <blockquote>“{resume.sourceNote}”</blockquote>
        <p className={styles.intro}>
          Aman’s note and both Python examples were written for this fictional
          portfolio. The three synthetic ticket exports are included in the
          report script.
        </p>
        <ul className={styles.files}>
          <li>
            <a href={resume.projects[0].source}>Weekly report script</a>
            <span>Python</span>
          </li>
          <li>
            <a href={resume.projects[1].source}>Reconciliation script</a>
            <span>Python</span>
          </li>
          <li>
            <a href="/handoff/evidence/weekly.csv">Combined ticket report</a>
            <span>CSV</span>
          </li>
        </ul>
      </section>
    </main>
  );
}
