"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Menu,
  Pause,
  Play,
  RotateCcw,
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
      "Aman wrote “helped with reporting” on his first résumé. Follow the paper from his hands to the project evidence behind that line.",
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
      "Three campus help desks kept separate CSVs. Aman’s Python script combined them into one weekly report. Those files give Tayo a place to start.",
    caption: "The Studio intake",
    credit: "Source material · First draft",
  },
  {
    label: "The rewrite",
    stop: 0.535,
    start: 0.412,
    eyebrow: "The revised résumé",
    lead: "One project.",
    italic: "A clearer line.",
    description: "",
    caption: "Aman’s revised résumé",
    credit: "One A4 page · Two documented projects",
  },
  {
    label: "The desk",
    stop: 0.732,
    start: 0.61,
    eyebrow: "At the hiring desk",
    lead: "On the",
    italic: "hiring desk.",
    description:
      "Aman’s résumé lands on the desk. The reviewer picks it up to read what he built.",
    caption: "The hiring desk",
    credit: "Fictional review · Human reader",
  },
  {
    label: "Decision",
    stop: 1,
    start: 0.922,
    eyebrow: "A fictional hiring decision",
    lead: "The final mark",
    italic: "is hers.",
    description:
      "The hiring manager stamps Aman’s résumé “Selected.” This is her decision in a fictional hiring story.",
    caption: "Selected",
    credit: "Fictional decision by the hiring manager",
  },
];
const chapterFor = (p: number) => chapters.findLastIndex((ch) => p >= ch.start);
type SceneController = { draw: (p: number) => void; resize: () => void };
type Controls = { seek: (p: number) => void; togglePlay: () => void };
// Preserve the opening pace and give the physical desk actions time to read.
const DESK_START = 0.6;
const DESK_TIME = DESK_START * 18;
const storyTime = (p: number) =>
  Math.min(p, DESK_START) * 18 + Math.max(0, p - DESK_START) * 33;
const storyProgress = (seconds: number) =>
  Math.min(seconds, DESK_TIME) / 18 + Math.max(0, seconds - DESK_TIME) / 33;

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
    [reading, setReading] = useState(false),
    [playing, setPlaying] = useState(false),
    [atEnd, setAtEnd] = useState(false),
    [available, setAvailable] = useState(false);
  const current = chapters[chapter];
  useEffect(() => {
    const section = story.current!,
      surface = canvas.current!,
      frame = film.current!;
    const segments = section.querySelectorAll<HTMLElement>(".hf-track button");
    let active = true,
      progress = 0,
      scene: SceneController | undefined,
      trigger: ScrollTrigger | undefined;
    let shutter: gsap.core.Timeline | undefined;
    let playback: gsap.core.Tween | undefined;
    let fallback = false;
    function stopPlayback() {
      if (!playback) return;
      playback.kill();
      playback = undefined;
      setPlaying(false);
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shortViewport = window.matchMedia("(max-height:570px)");
    function paint(p: number) {
      progress = Math.max(0, Math.min(1, p));
      scene?.draw(progress);
      frame.style.setProperty(
        "--team-alpha",
        String(ramp(progress, 0.3, 0.37) * (1 - ramp(progress, 0.408, 0.47))),
      );
      segments.forEach((segment, i) => {
        const start = chapters[i].start,
          end = chapters[i + 1]?.start ?? 1;
        segment.style.setProperty(
          "--played",
          String(Math.max(0, Math.min(1, (progress - start) / (end - start)))),
        );
      });
      setChapter(chapterFor(progress));
      setReading(progress >= 0.814);
      setAtEnd(progress >= 0.9999);
    }
    function setup() {
      trigger?.animation?.kill();
      trigger?.kill();
      trigger = undefined;
      const paged = reduced.matches || shortViewport.matches || fallback;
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
      stopPlayback();
      shutter?.kill();
      frame.dataset.loading = "false";
      setup();
    };
    reduced.addEventListener("change", changePreference);
    shortViewport.addEventListener("change", changePreference);
    function position(p: number) {
      if (!trigger) {
        paint(p);
        return;
      }
      window.scrollTo({
        top: Math.round(trigger.start + (trigger.end - trigger.start) * p),
        behavior: "instant",
      });
      ScrollTrigger.update();
    }
    run.current = {
      seek(p) {
        stopPlayback();
        position(p);
      },
      togglePlay() {
        if (!trigger) {
          const next = (chapterFor(progress) + 1) % chapters.length;
          position(chapters[next].stop);
          return;
        }
        if (playback) {
          stopPlayback();
          return;
        }
        const from = progress >= 0.9999 ? 0 : progress;
        if (from === 0) position(0);
        const cursor = { seconds: storyTime(from) };
        setPlaying(true);
        playback = gsap.to(cursor, {
          seconds: storyTime(1),
          ease: "none",
          duration: storyTime(1) - cursor.seconds,
          onUpdate: () => position(storyProgress(cursor.seconds)),
          onComplete: () => {
            playback = undefined;
            setPlaying(false);
          },
        });
      },
    };
    const interrupt = (event: Event) => {
      if (
        event instanceof KeyboardEvent &&
        ![
          "Tab",
          "ArrowUp",
          "ArrowDown",
          "PageUp",
          "PageDown",
          "Home",
          "End",
          "Escape",
          " ",
        ].includes(event.key)
      )
        return;
      if (
        event.type === "pointerdown" &&
        (event.target as Element)?.closest?.(".hf-transport")
      )
        return;
      if (
        event instanceof KeyboardEvent &&
        event.key === " " &&
        (event.target as Element)?.closest?.(".hf-transport")
      )
        return;
      stopPlayback();
    };
    const onVisibility = () => {
      if (document.hidden) stopPlayback();
    };
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("pointerdown", interrupt, { passive: true });
    window.addEventListener("touchmove", interrupt, { passive: true });
    window.addEventListener("keydown", interrupt);
    document.addEventListener("visibilitychange", onVisibility);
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
        setAvailable(true);
        if (!shutter?.isActive() || reduced.matches || progress > 0.02)
          frame.dataset.loading = "false";
      })
      .catch(() => {
        if (active) {
          frame.dataset.loading = "false";
          frame.dataset.fallback = "true";
          fallback = true;
          setAvailable(true);
          stopPlayback();
          setup();
        }
      });
    return () => {
      active = false;
      trigger?.animation?.kill();
      trigger?.kill();
      shutter?.kill();
      playback?.kill();
      window.removeEventListener("wheel", interrupt);
      window.removeEventListener("pointerdown", interrupt);
      window.removeEventListener("touchmove", interrupt);
      window.removeEventListener("keydown", interrupt);
      document.removeEventListener("visibilitychange", onVisibility);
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
              <figure
                className="hf-figure"
                aria-label={
                  (chapter < 2 ? "The handoff" : current.caption) +
                  " · " +
                  (chapter < 2 ? "An interactive résumé story" : current.credit)
                }
              >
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
              </figure>
              <div className="hf-copy">
                <p className="hf-eyebrow">
                  <span />
                  {current.eyebrow}
                </p>
                <h1 id="story-title" tabIndex={-1}>
                  {chapter === 3 && reading ? "She checks" : current.lead}
                  <em>
                    {chapter === 3 && reading ? "the work." : current.italic}
                  </em>
                </h1>
                {chapter === 2 ? (
                  <dl className="hf-revision">
                    <div>
                      <dt>First draft</dt>
                      <dd>“{sampleResume.roughLine}”</dd>
                    </div>
                    <div>
                      <dt>Revised line</dt>
                      <dd>{sampleResume.projects[0].bullets[0]}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="hf-deck">
                    {chapter === 3 && reading
                      ? "Each ticket keeps its original desk and ID. The reviewer can trace Aman’s work back to the files behind his résumé."
                      : current.description}
                  </p>
                )}
                <div className="hf-actions">
                  <button
                    type="button"
                    className="hf-key hf-transport"
                    disabled={!available}
                    aria-busy={!available}
                    onClick={() => run.current?.togglePlay()}
                  >
                    <span className="hf-motion-label">
                      {playing ? (
                        <Pause
                          size={16}
                          fill="currentColor"
                          aria-hidden="true"
                        />
                      ) : atEnd ? (
                        <RotateCcw size={16} aria-hidden="true" />
                      ) : (
                        <Play
                          size={16}
                          fill="currentColor"
                          aria-hidden="true"
                        />
                      )}
                      {!available
                        ? "Loading handoff…"
                        : playing
                          ? "Pause story"
                          : atEnd
                            ? "Replay the handoff"
                            : "Play the handoff"}
                    </span>
                    <span className="hf-stepped-label">
                      {chapter === 4 ? "Back to first draft" : "Next chapter"}
                    </span>
                  </button>
                  {chapter === 2 || chapter === 3 ? (
                    <Link className="hf-textlink" href="/sample-resume">
                      Inspect the résumé
                    </Link>
                  ) : chapter === 1 ? (
                    <Link
                      className="hf-textlink"
                      href="/sample-resume#evidence"
                    >
                      Read the evidence
                    </Link>
                  ) : (
                    <Link className="hf-textlink" href="/studio">
                      Build my résumé
                    </Link>
                  )}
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
                    <span className="hf-step" aria-hidden="true">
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
