"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowDown,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Menu,
  X,
} from "lucide-react";
import { drawFold, ramp } from "./paper";
import { agentRoles } from "@/lib/studio/agents";
import { sampleResume } from "./sample";
import "./handoff.css";

const chapters = [
  {
    label: "First draft",
    stop: 0,
    start: 0,
    eyebrow: "For students & new graduates",
    lead: "Your first résumé",
    italic: "starts in class.",
    description:
      "A course project. A few lines of Python. A problem you helped solve. Follow Aman’s first résumé from his hands to a hiring desk.",
    caption: "Aman Kumar",
    credit: "Final-year student · Pune",
  },
  {
    label: "Inside Tayo",
    stop: 0.39,
    start: 0.18,
    eyebrow: "Inside the Studio",
    lead: "Start with",
    italic: "what happened.",
    description:
      "“Helped with reporting” leaves out the work. Aman’s project files show how he combined three campus help-desk exports and checked the result.",
    caption: "The Studio intake",
    credit: "Source material · First draft",
  },
  {
    label: "The rewrite",
    stop: 0.535,
    start: 0.412,
    eyebrow: "The revised résumé",
    lead: "Give the work",
    italic: "its own line.",
    description:
      "Two project entries name what Aman built, how he checked it and where a reviewer can find the source. Read the same résumé at full size.",
    caption: "Aman’s revised résumé",
    credit: "One A4 page · Two documented projects",
  },
  {
    label: "The desk",
    stop: 0.732,
    start: 0.65,
    eyebrow: "At the hiring desk",
    lead: "A page for",
    italic: "a person.",
    description:
      "The revised sheet settles on the desk. The hiring manager picks it up and reads Aman’s project work.",
    caption: "The hiring desk",
    credit: "Fictional review · Human reader",
  },
  {
    label: "Decision",
    stop: 1,
    start: 0.915,
    eyebrow: "A fictional hiring decision",
    lead: "The final mark",
    italic: "is hers.",
    description:
      "In this story, the hiring manager reads the résumé and stamps it “Selected.” She makes the decision. You can take your own first draft into the Studio.",
    caption: "Selected",
    credit: "Fictional decision by the hiring manager",
  },
];
const chapterFor = (p: number) => chapters.findLastIndex((ch) => p >= ch.start);
type SceneController = { draw: (p: number) => void; resize: () => void };
type Controls = { seek: (p: number) => void };

function Logo() {
  return (
    <span className="hf-logo">
      <span aria-hidden="true" className="hf-logo-mark" />
      Tayo<span className="hf-logo-dot">.</span>
    </span>
  );
}

export default function Handoff() {
  const story = useRef<HTMLElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    fold = useRef<HTMLCanvasElement>(null);
  const film = useRef<HTMLDivElement>(null),
    menuButton = useRef<HTMLButtonElement>(null);
  const run = useRef<Controls | null>(null);
  const [chapter, setChapter] = useState(0),
    [open, setOpen] = useState(false),
    [reading, setReading] = useState(false);
  const current = chapters[chapter];
  useEffect(() => {
    const section = story.current!,
      surface = canvas.current!,
      frame = film.current!;
    const meter = section.querySelector<HTMLElement>(".hf-meter")!;
    let active = true,
      progress = 0,
      scene: SceneController | undefined,
      trigger: ScrollTrigger | undefined;
    let shutter: gsap.core.Timeline | undefined;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shortViewport = window.matchMedia("(max-height:570px)");
    function paint(p: number) {
      progress = Math.max(0, Math.min(1, p));
      scene?.draw(progress);
      frame.style.setProperty(
        "--team-alpha",
        String(ramp(progress, 0.3, 0.37) * (1 - ramp(progress, 0.408, 0.47))),
      );
      meter.style.transform = `scaleX(${progress})`;
      setChapter(chapterFor(progress));
      setReading(progress >= 0.814);
    }
    function setup() {
      trigger?.animation?.kill();
      trigger?.kill();
      trigger = undefined;
      const paged = reduced.matches || shortViewport.matches;
      section.dataset.motion = paged ? "reduced" : "scroll";
      if (paged) {
        paint(0);
        return;
      }
      gsap.registerPlugin(ScrollTrigger);
      trigger = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        invalidateOnRefresh: true,
        animation: gsap.fromTo(
          { p: 0 },
          { p: 0 },
          {
            p: 1,
            ease: "none",
            paused: true,
            onUpdate: function () {
              paint(this.targets()[0].p);
            },
          },
        ),
        scrub: true,
      });
      trigger.refresh();
      paint(trigger.progress);
    }
    setup();
    const observer = new ResizeObserver(() => {
      scene?.resize();
      scene?.draw(progress);
    });
    observer.observe(frame);
    const changePreference = () => {
      shutter?.kill();
      frame.dataset.loading = "false";
      setup();
    };
    reduced.addEventListener("change", changePreference);
    shortViewport.addEventListener("change", changePreference);
    run.current = {
      seek(p) {
        if (reduced.matches || !trigger) {
          paint(p);
          return;
        }
        window.scrollTo({
          top: Math.round(trigger.start + (trigger.end - trigger.start) * p),
          behavior: "instant",
        });
        ScrollTrigger.update();
      },
    };
    const loader = fold.current!,
      ctx = loader.getContext("2d");
    const showLoader = !reduced.matches && progress < 0.02 && ctx;
    if (showLoader) {
      frame.dataset.loading = "true";
      const anim = { t: 0 };
      drawFold(ctx, loader.width, loader.height, 0);
      shutter = gsap
        .timeline({
          onComplete: () => {
            if (scene) frame.dataset.loading = "false";
          },
        })
        .to(anim, {
          t: 1,
          duration: 0.74,
          ease: "power2.inOut",
          onUpdate: () => drawFold(ctx, loader.width, loader.height, anim.t),
        });
    }
    void import("./scene")
      .then(async ({ createScene, loadPhotos }) => {
        const photos = await loadPhotos();
        if (!active) return;
        scene = createScene(surface, photos);
        scene.draw(progress);
        frame.dataset.ready = "true";
        if (!shutter?.isActive() || reduced.matches || progress > 0.02)
          frame.dataset.loading = "false";
      })
      .catch(() => {
        if (active) {
          frame.dataset.loading = "false";
          frame.dataset.fallback = "true";
        }
      });
    return () => {
      active = false;
      trigger?.animation?.kill();
      trigger?.kill();
      shutter?.kill();
      observer.disconnect();
      reduced.removeEventListener("change", changePreference);
      shortViewport.removeEventListener("change", changePreference);
      run.current = null;
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  function go(i: number) {
    run.current?.seek(
      chapters[Math.max(0, Math.min(chapters.length - 1, i))].stop,
    );
  }
  return (
    <main className="hf">
      <a className="hf-skip" href="#after-story">
        Skip the animated story
      </a>
      <section
        ref={story}
        className="hf-story"
        aria-label="A student résumé’s journey"
      >
        <div className="hf-sticky">
          <header className="hf-header">
            <div className="hf-nav-inner">
              <Link href="/" aria-label="Tayo home">
                <Logo />
              </Link>
              <nav aria-label="Primary" className="hf-desknav">
                <a
                  href="#story-title"
                  aria-current="page"
                  onClick={(e) => {
                    e.preventDefault();
                    go(0);
                    document
                      .getElementById("story-title")
                      ?.focus({ preventScroll: true });
                  }}
                >
                  The handoff
                </a>
                <Link href="/studio?tab=agents">Agent desk</Link>
                <Link href="/shield">InterviewShield</Link>
              </nav>
              <div className="hf-nav-end">
                <Link className="hf-signin" href="/login">
                  Sign in
                </Link>
                <Link className="hf-studio" href="/studio">
                  Open Studio
                </Link>
                <button
                  className="hf-menu"
                  ref={menuButton}
                  type="button"
                  aria-label={open ? "Close navigation" : "Open navigation"}
                  aria-expanded={open}
                  aria-controls="hf-navigation"
                  onClick={() => setOpen(!open)}
                >
                  {open ? <X size={18} /> : <Menu size={18} />}
                </button>
              </div>
              {open && (
                <nav
                  className="hf-pop"
                  id="hf-navigation"
                  aria-label="Mobile navigation"
                >
                  <Link href="/studio?tab=agents">Agent desk</Link>
                  <Link href="/shield">InterviewShield</Link>
                  <Link href="/plans">Plans</Link>
                  <Link href="/login">Sign in</Link>
                </nav>
              )}
            </div>
          </header>
          <div className="hf-body">
            <div className="hf-spread">
              <figure className="hf-figure">
                <div className="hf-frame" ref={film} data-chapter={chapter}>
                  <canvas
                    className="hf-canvas"
                    ref={canvas}
                    aria-hidden="true"
                  />
                  <div className="hf-org" aria-hidden="true">
                    <b>Tayo Head</b>
                    <div className="hf-org-roles">
                      {agentRoles.map((role) => (
                        <span key={role}>{role}</span>
                      ))}
                    </div>
                  </div>
                  <div className="hf-fold" aria-hidden="true">
                    <canvas ref={fold} width="144" height="144" />
                  </div>
                  <div className="hf-photo-caption">
                    <span>{current.caption}</span>
                    <small>{current.credit}</small>
                  </div>
                </div>
                <figcaption className="hf-figline">
                  <span className="hf-caption-dot" />
                  {chapter < 2 ? "The handoff" : current.caption}
                  <span className="hf-fig-sep" />
                  {chapter < 2 ? "An interactive résumé story" : current.credit}
                </figcaption>
              </figure>
              <div className="hf-copy">
                <p className="hf-eyebrow">
                  <span />
                  {current.eyebrow}
                </p>
                <h1 id="story-title" tabIndex={-1}>
                  {current.lead}
                  <em>{current.italic}</em>
                </h1>
                <p className="hf-deck">{current.description}</p>
                <div className="hf-actions">
                  {chapter === 0 && (
                    <button className="hf-key" onClick={() => go(1)}>
                      <ArrowDown size={17} aria-hidden="true" />
                      Follow the paper
                    </button>
                  )}
                  {chapter === 1 && (
                    <Link className="hf-key" href="/sample-resume#evidence">
                      <BookOpen size={16} />
                      Read the evidence
                    </Link>
                  )}
                  {chapter === 2 && (
                    <Link className="hf-key" href="/sample-resume">
                      <FileText size={16} />
                      Inspect the résumé
                    </Link>
                  )}
                  {chapter === 3 && (
                    <button
                      className="hf-key"
                      onClick={() => run.current?.seek(reading ? 1 : 0.851)}
                    >
                      <BookOpen size={16} />
                      {reading ? "See the decision" : "See the review"}
                    </button>
                  )}
                  {chapter === 4 && (
                    <Link className="hf-key" href="/studio">
                      Start my résumé
                    </Link>
                  )}
                  <Link
                    className="hf-textlink"
                    href={
                      chapter === 0 || chapter === 4
                        ? "/studio?tab=agents"
                        : chapter === 2
                          ? "/sample-resume#evidence"
                          : "/sample-resume"
                    }
                  >
                    {chapter === 0 || chapter === 4
                      ? "Meet the agents"
                      : chapter === 2
                        ? "Project sources"
                        : "Full-size A4"}
                  </Link>
                </div>
              </div>
            </div>
            <div className="hf-controls">
              <div className="hf-control-head">
                <span>Story chapters</span>
                <small>Scroll to follow the sheet</small>
              </div>
              <nav
                aria-label="Story chapters"
                className="hf-track"
                onKeyDown={(e) => {
                  if (
                    e.key !== "ArrowLeft" &&
                    e.key !== "ArrowRight" &&
                    e.key !== "Home" &&
                    e.key !== "End"
                  )
                    return;
                  e.preventDefault();
                  const next =
                    e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? 4
                        : Math.max(
                            0,
                            Math.min(
                              4,
                              chapter + (e.key === "ArrowRight" ? 1 : -1),
                            ),
                          );
                  go(next);
                  e.currentTarget
                    .querySelectorAll("button")
                    [next]?.focus({ preventScroll: true });
                }}
              >
                {chapters.map((item, i) => (
                  <button
                    key={item.label}
                    type="button"
                    aria-current={i === chapter ? "step" : undefined}
                    onClick={() => go(i)}
                  >
                    <span className="hf-step">
                      <span />
                    </span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
              <div className="hf-steppers">
                <button
                  type="button"
                  aria-label="Previous chapter"
                  disabled={chapter === 0}
                  onClick={() => go(chapter - 1)}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Next chapter"
                  disabled={chapter === 4}
                  onClick={() => go(chapter + 1)}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </div>
          <div className="hf-progress" aria-hidden="true">
            <i className="hf-meter" />
          </div>
        </div>
      </section>
      <section className="hf-after" id="after-story" tabIndex={-1}>
        <div>
          <p className="hf-eyebrow">
            <span />
            Candidate Studio
          </p>
          <h2>
            Bring your <em>own draft.</em>
          </h2>
          <p>
            Choose a role, check the evidence behind a project and shape the
            page you want to send.
          </p>
          <Link className="hf-key" href="/studio">
            Open my workspace
          </Link>
        </div>
        <div className="hf-reads">
          <Link href="/sample-resume">
            <FileText />
            <span>
              Read Aman’s résumé<small>Full-size, printable A4</small>
            </span>
          </Link>
          <Link href="/studio?tab=agents">
            <BookOpen />
            <span>
              Explore the agent desk
              <small>One head and five specialist tools</small>
            </span>
          </Link>
          <details>
            <summary>Read the story transcript</summary>
            <p>
              Aman Kumar is a fictional final-year student in Pune. He stands
              holding a sparse first résumé. The sheet lifts from his hands,
              bends towards Tayo’s intake and disappears inside. It emerges with
              two project entries grounded in the example files.
            </p>
            <p>
              {sampleResume.sourceNote} The revised sheet lands on a desk. A
              hiring manager picks it up, reads it, then presses a stamp onto
              the page. “Selected” is her fictional decision.
            </p>
          </details>
        </div>
      </section>
      <footer className="hf-footer">
        <Link href="/" aria-label="Tayo home">
          <Logo />
        </Link>
        <nav aria-label="Footer">
          <Link href="/studio">Studio</Link>
          <Link href="/shield">InterviewShield</Link>
          <Link href="/plans">Plans</Link>
        </nav>
      </footer>
    </main>
  );
}
