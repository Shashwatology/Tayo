"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  CirclePlay,
  FileText,
  Layers,
  ListChecks,
  Map,
  Menu,
  X,
} from "lucide-react";
import styles from "./home.module.css";

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrap.current?.contains(event.target))
        setOpen(false);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);
  return (
    <div ref={wrap} className={styles.mobileMenu}>
      <button
        ref={toggle}
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={21} /> : <Menu size={21} />}
      </button>
      {open && (
        <nav id={menuId} aria-label="Mobile navigation">
          <Link href="/studio">Career studio</Link>
          <Link href="/shield">InterviewShield</Link>
          <Link href="/plans">Pricing</Link>
          <Link href="/login">Sign in</Link>
        </nav>
      )}
    </div>
  );
}

export function FilmButton() {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const titleId = useId();
  return (
    <>
      <button
        className={styles.watch}
        onClick={() => {
          dialog.current?.showModal();
          video.current?.play().catch(() => {});
        }}
      >
        <CirclePlay size={20} strokeWidth={1.5} /> Watch film
      </button>
      <dialog
        className={styles.film}
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => video.current?.pause()}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <div className={styles.filmHead}>
          <h2 id={titleId}>Inside Tayo</h2>
          <button
            aria-label="Close film"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} />
          </button>
        </div>
        <video
          ref={video}
          controls
          playsInline
          preload="none"
          poster="/editorial/film-poster.jpg"
          width="1280"
          height="720"
        >
          <source src="/editorial/inside-tayo.mp4" type="video/mp4" />
          <track
            kind="captions"
            srcLang="en"
            label="English"
            src="/editorial/inside-tayo.vtt"
          />
        </video>
        <p>
          Silent product film. A résumé becomes a career map, a tailored
          application and an interview plan.
        </p>
      </dialog>
    </>
  );
}

const steps = [
  {
    label: "Career map",
    icon: Map,
    title: "See where your experience fits.",
    body: "Start with projects you can explain. Tayo connects the skills in your résumé to a target role.",
    card: "Career map",
    heading: "Frontend engineer",
    eyebrow: "Target role",
    rows: [
      ["React", "Project evidence"],
      ["TypeScript", "Project evidence"],
      ["System design", "Learning goal"],
    ],
    cta: "Build your map",
  },
  {
    label: "Application",
    icon: Layers,
    title: "Tailor the evidence you already have.",
    body: "Compare a job description with your experience, identify missing terms and draft a résumé grounded in your own work.",
    card: "Application brief",
    heading: "Frontend engineer",
    eyebrow: "Role requirements",
    rows: [
      ["React components", "Supported"],
      ["Typed APIs", "Supported"],
      ["Accessibility audits", "Evidence needed"],
    ],
    cta: "Tailor an application",
  },
  {
    label: "Outreach",
    icon: FileText,
    title: "Give your follow-up some context.",
    body: "Prepare a referral note with the role, your strongest project and a clear ask. Review the message before sending it.",
    card: "Outreach draft",
    heading: "A referral request",
    eyebrow: "Message outline",
    rows: [
      ["Introduce the role", "Opening"],
      ["Link a relevant project", "Evidence"],
      ["Ask for a referral", "Next step"],
    ],
    cta: "Prepare a note",
  },
  {
    label: "Interview",
    icon: ListChecks,
    title: "Study for the interview ahead.",
    body: "Carry your experience into a role-specific prep guide, with technical exercises and project stories to practise.",
    card: "Interview guide",
    heading: "Technical interview",
    eyebrow: "Prep plan",
    rows: [
      ["Explain a design decision", "Project story"],
      ["Practise a data structure", "DSA"],
      ["Prepare team questions", "Discussion"],
    ],
    cta: "Open interview prep",
  },
] as const;

export function Preview() {
  const [selected, select] = useState(0);
  const group = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const step = steps[selected];
  function move(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let to: number;
    switch (event.key) {
      case "ArrowRight":
        to = (index + 1) % steps.length;
        break;
      case "ArrowLeft":
        to = (index + steps.length - 1) % steps.length;
        break;
      case "Home":
        to = 0;
        break;
      case "End":
        to = steps.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    select(to);
    buttons.current[to]?.focus();
  }
  return (
    <div className={styles.preview}>
      <div
        className={styles.tabs}
        role="tablist"
        aria-label="Application stages"
      >
        {steps.map((item, index) => (
          <button
            type="button"
            role="tab"
            key={item.label}
            id={group + "-tab-" + index}
            aria-controls={group + "-panel"}
            aria-selected={selected === index}
            tabIndex={selected === index ? 0 : -1}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            onClick={() => select(index)}
            onKeyDown={(event) => move(event, index)}
          >
            <item.icon size={18} strokeWidth={1.5} />
            {item.label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        tabIndex={0}
        className={styles.panel}
        id={group + "-panel"}
        aria-labelledby={group + "-tab-" + selected}
      >
        <div className={styles.explain}>
          <h3>{step.title}</h3>
          <p>{step.body}</p>
          <Link href="/studio">
            {step.cta} <ArrowRight size={16} />
          </Link>
        </div>
        <article className={styles.sample} aria-label={"Example " + step.card}>
          <div className={styles.sampleTop}>
            <span>
              <FileText size={14} />
              {step.card}
            </span>
            <small>Sample</small>
          </div>
          <div className={styles.sampleBody}>
            <span className={styles.sampleLabel}>{step.eyebrow}</span>
            <h4>{step.heading}</h4>
            <ul>
              {step.rows.map(([name, state], i) => (
                <li key={name}>
                  <span>{name}</span>
                  <small>
                    {selected === 0 && i < 2 ? (
                      <Check size={12} />
                    ) : (
                      <ChevronRight size={12} />
                    )}{" "}
                    {state}
                  </small>
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </div>
  );
}

export function ScrollMotion() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let clean: (() => void) | undefined;
    let generation = 0;
    async function run() {
      const current = ++generation;
      clean?.();
      clean = undefined;
      if (preference.matches) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (current !== generation) return;
      gsap.registerPlugin(ScrollTrigger);
      const photo = document.querySelector("." + styles.heroPhoto);
      if (!photo) return;
      const context = gsap.context(() => {
        gsap.fromTo(
          photo,
          { scale: 1.005 },
          {
            scale: 1.065,
            ease: "none",
            scrollTrigger: {
              trigger: photo,
              start: "top top",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });
      clean = () => context.revert();
    }
    void run();
    preference.addEventListener("change", run);
    return () => {
      generation++;
      clean?.();
      preference.removeEventListener("change", run);
    };
  }, []);
  return null;
}

export function SignalObject() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let disposed = false;
    let disposeScene: (() => void) | undefined;
    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        try {
          const { createSignal } = await import("./signal");
          if (!disposed) disposeScene = createSignal(node);
        } catch {
          /* The CSS drawing also works on devices without WebGL. */
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(node);
    return () => {
      disposed = true;
      observer.disconnect();
      disposeScene?.();
    };
  }, []);
  return (
    <div className={styles.signalObject} ref={host} aria-hidden="true">
      <div className={styles.signalFallback}>
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            style={{
              width: 82 - i * 3 + "%",
              height: 46 - i * 1.55 + "%",
              top: 30 + i * 1.2 + "%",
            }}
          />
        ))}
      </div>
    </div>
  );
}
