import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, ShieldCheck, Star } from "lucide-react";
import {
  MobileMenu,
  Preview,
  SignalObject,
} from "@/components/editorial/Interactions";
import styles from "@/components/editorial/home.module.css";
import { AgentsDetail } from "@/components/journey/AgentsDetail";
import { Story } from "@/components/journey/Story";
import { SmoothScroll } from "@/components/journey/SmoothScroll";
import { StudioLink } from "@/components/account/StudioLink";

export const metadata: Metadata = {
  title: "Tayo — Your résumé has a long way to travel",
  description:
    "Build a career map from your résumé, compare live employer openings, review application material and practice for interviews in one workspace.",
  openGraph: {
    title: "Tayo — Your résumé has a long way to travel",
    description:
      "A career studio for students and early-career applicants, with résumé matching, job research and interview practice.",
    images: ["/landing/story/og.jpg"],
  },
};

/** The wordmark: a serif "Tayo" closed with a coral full stop. */
function Brand() {
  return (
    <Link className={styles.brand} href="/" aria-label="Tayo home">
      Tayo<span aria-hidden="true">.</span>
    </Link>
  );
}

export default function Home() {
  return (
    <main className={styles.home} id="top">
      <a href="#main-content" className={styles.skip}>
        Skip to content
      </a>
      <div className={styles.bar}>
        <div className={styles.shell}>
          <header className={styles.header}>
            <div className={styles.brandLinks}>
              <Brand />
              <a
                className={styles.repoStar}
                href="https://github.com/Shashwatology/Tayo"
                aria-label="Star Tayo on GitHub"
                title="Star Tayo on GitHub"
              >
                <Star size={14} aria-hidden="true" />
                GitHub
              </a>
            </div>
            <nav className={styles.nav} aria-label="Primary navigation">
              <Link href="/studio">Career studio</Link>
              <a href="#agents">The agents</a>
              <Link href="/shield">InterviewShield</Link>
              <Link href="/plans">Pricing</Link>
            </nav>
            <div className={styles.navActions}>
              <Link className={styles.signIn} href="/login">
                Sign in
              </Link>
              <StudioLink className={styles.navCta}>
                <span className={styles.navCtaIcon}>
                  <ArrowUpRight size={15} />
                </span>
              </StudioLink>
              <MobileMenu />
            </div>
          </header>
        </div>
      </div>

      <Story />

      <div className={styles.shell}>
        <AgentsDetail />
        <section
          className={styles.workflow}
          id="inside"
          aria-labelledby="workflow-title"
        >
          <div className={styles.sectionTop}>
            <span className={styles.kicker}>
              <span className={styles.tick} /> Inside the studio
            </span>
            <a className={styles.sectionLink} href="#for-teams">
              For hiring teams <ArrowDown size={14} />
            </a>
          </div>
          <div className={styles.sectionHeading} data-reveal="">
            <h2 id="workflow-title">One role, start to finish.</h2>
            <p>
              Follow a sample application from the first match to interview day.
            </p>
          </div>
          <div data-reveal="">
            <Preview />
          </div>
        </section>
        <section
          className={styles.teams}
          id="for-teams"
          aria-labelledby="teams-title"
          data-reveal=""
        >
          <div className={styles.teamCopy}>
            <div className={styles.kicker}>
              <ShieldCheck size={16} /> InterviewShield
            </div>
            <h2 id="teams-title">
              A closer look at
              <br />
              the interview.
            </h2>
            <p>
              Give the candidate a clear consent step and the interviewer a
              shared record of observations and follow-up questions.
            </p>
            <Link className={styles.lightButton} href="/shield">
              Explore InterviewShield <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className={styles.teamVisual}>
            <SignalObject />
          </div>
        </section>
        <footer className={styles.footer}>
          <Brand />
          <nav aria-label="Footer navigation">
            <Link href="/studio">Career studio</Link>
            <a href="#agents">The agents</a>
            <Link href="/dashboard">Research dashboard</Link>
            <Link href="/shield">InterviewShield</Link>
            <Link href="/plans">
              Plans <ArrowRight size={14} />
            </Link>
          </nav>
        </footer>
      </div>
      <SmoothScroll />
    </main>
  );
}
