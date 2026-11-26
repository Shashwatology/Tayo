import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import {
  FilmButton,
  MobileMenu,
  Preview,
  ScrollMotion,
  SignalObject,
} from "@/components/editorial/Interactions";
import styles from "@/components/editorial/home.module.css";

export const metadata: Metadata = {
  title: "Tayo — Your next move",
  description:
    "Build a career map from your résumé, find openings and prepare for interviews. Hiring teams can review interview sessions with Tayo InterviewShield.",
  openGraph: {
    title: "Tayo — Your next move",
    description: "A workspace for your job search, from résumé to interview.",
    images: ["/editorial/paper-steps.webp"],
  },
};

function Brand() {
  return (
    <Link className={styles.brand} href="/" aria-label="Tayo home">
      <Image src="/brand/tayo-mark.svg" height={39} width={39} alt="" />
      <span>Tayo</span>
    </Link>
  );
}

export default function Home() {
  return (
    <main className={styles.home} id="top">
      <a href="#main-content" className={styles.skip}>
        Skip to content
      </a>
      <div className={styles.shell}>
        <header className={styles.header}>
          <Brand />
          <nav className={styles.nav} aria-label="Primary navigation">
            <Link href="/studio">Career studio</Link>
            <Link href="/shield">InterviewShield</Link>
            <Link href="/plans">Pricing</Link>
          </nav>
          <div className={styles.navActions}>
            <Link className={styles.signIn} href="/login">
              Sign in
            </Link>
            <Link className={styles.navCta} href="/studio">
              Open studio <ArrowUpRight size={15} />
            </Link>
            <MobileMenu />
          </div>
        </header>
        <section
          className={styles.hero}
          id="main-content"
          aria-labelledby="hero-title"
        >
          <div className={styles.heroCopy}>
            <div className={styles.kicker}>
              <span className={styles.tick} /> Career studio
            </div>
            <h1 id="hero-title">
              Your next <br />
              move<span>.</span>
            </h1>
            <p>
              Turn your résumé into a career map. Find relevant roles, shape
              your application, and walk into each interview prepared.
            </p>
            <div className={styles.heroActions}>
              <Link className={styles.primary} href="/studio">
                Start your workspace <ArrowUpRight size={18} />
              </Link>
              <FilmButton />
            </div>
          </div>
          <figure className={styles.figure}>
            <div className={styles.photoWrap}>
              <Image
                src="/editorial/paper-steps.webp"
                alt="A vermilion ribbon winds up a staircase built from layers of paper."
                width={1536}
                height={1024}
                sizes="(max-width: 760px) 94vw, 54vw"
                preload
                className={styles.heroPhoto}
              />
            </div>
          </figure>
        </section>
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
          <div className={styles.sectionHeading}>
            <h2 id="workflow-title">One role, start to finish.</h2>
            <p>
              Follow a sample application from the first match to interview day.
            </p>
          </div>
          <Preview />
        </section>
        <section
          className={styles.teams}
          id="for-teams"
          aria-labelledby="teams-title"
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
            <Link href="/dashboard">Research dashboard</Link>
            <Link href="/shield">InterviewShield</Link>
            <Link href="/plans">
              Plans <ArrowRight size={14} />
            </Link>
          </nav>
        </footer>
      </div>
      <ScrollMotion />
    </main>
  );
}
