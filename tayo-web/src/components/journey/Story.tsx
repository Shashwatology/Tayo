"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarCheck, Star } from "lucide-react";
import home from "@/components/editorial/home.module.css";
import { AgentFlow } from "./AgentFlow";
import { agents } from "./data";
import { useSheetProfile } from "./profile";
import { Sheet } from "./Sheet";
import { createStory } from "./story-engine";
import s from "./journey.module.css";
import st from "./story.module.css";

/**
 * One of the two people, alive: short looping clips of them laid over their
 * picture. The engine fetches a clip when the story reaches it and fades from
 * one to the next; with no clip showing, the picture underneath is the person.
 */
function Actor({
  who,
  clips,
  className,
}: {
  who: "him" | "her";
  clips: string[];
  className: string;
}) {
  return (
    <div
      className={st.actor + " " + className}
      data-j="actor"
      data-who={who}
      aria-hidden="true"
    >
      {clips.map((clip) => (
        <video
          key={clip}
          data-clip={clip}
          src={"/landing/story/" + who + "-" + clip + ".mp4"}
          muted
          loop
          playsInline
          preload="none"
          tabIndex={-1}
          disablePictureInPicture
        />
      ))}
    </div>
  );
}

const DESK = "/landing/story/desk.webp";
const ROOM = "/landing/story/workshop.webp";
const OFFICE = "/landing/story/office-desk.webp";
const DESK_ALT =
  "Illustration: a student sits at a wooden desk by a window, his hands on a laptop. A small printer and an envelope with a red seal are on the desk beside him.";
const OFFICE_ALT =
  "Illustration: a hiring manager sits at her office desk, a brass lamp beside her and shelves of binders behind, reading a document on her computer screen.";

/** Lines shown beside the flowchart as the story moves through the agents. */
const statusLines = [
  "The envelope is on its way",
  "Lead agent · opens it and reads every line",
  ...agents.map((agent) => agent.working),
  "A new page · the same work, in the right order",
];

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p className={s.kicker}>
      <span className={s.tick} />
      {children}
    </p>
  );
}

function AgentsCopy() {
  return (
    <>
      <Kicker>The Tayo system</Kicker>
      <h2>It doesn’t travel alone.</h2>
      <p className={s.sub}>
        Five agents, one job each. Nothing is sent without your yes.
      </p>
    </>
  );
}

function Legend() {
  return (
    <p className={s.legend}>
      <span>
        <i className={s.dot} data-status="live" /> Live in Studio
      </span>
      <span>
        <i className={s.dot} data-status="partial" /> Live in part
      </span>
      <span>
        <i className={s.dot} data-status="build" /> In build
      </span>
      <a href="#agents">What each agent does today</a>
    </p>
  );
}

function DeskCopy() {
  return (
    <>
      <Kicker>The other side of the screen</Kicker>
      <h2>Someone opens it.</h2>
      <p className={s.sub}>
        A full inbox, a short morning. This time the proof is on line three.
      </p>
    </>
  );
}

function SelectedCopy() {
  return (
    <>
      <Kicker>Illustrated ending</Kicker>
      <h2>Selected.</h2>
      <p className={s.sub}>
        Always a person’s decision. Tayo makes sure your real work is what she
        sees.
      </p>
      <div className={s.actions}>
        <Link className={home.primary} href="/studio">
          Open Career Studio <ArrowUpRight size={17} />
        </Link>
        <Link className={s.textLink} href="/shield">
          For hiring teams <ArrowUpRight size={14} />
        </Link>
      </div>
      <p className={s.fine}>Tayo does not promise interviews or offers.</p>
    </>
  );
}

/** Her screen: an inbox with one application open. The page itself docks into it. */
function Screen({
  name,
  role,
  className = "",
  children,
}: {
  name: string;
  role: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const live = !children;
  return (
    <div
      className={st.screen + (className ? " " + className : "")}
      data-j={live ? "screen" : undefined}
      aria-hidden="true"
    >
      <div className={st.screenBar}>
        <i />
        <i />
        <i />
        <span>Applications</span>
        <b>1 new</b>
      </div>
      <div className={st.applicant}>
        <span>
          <strong>{name}</strong>
          <small>{role} · new application</small>
        </span>
        <span className={st.pass}>Pass</span>
        <span className={st.select} data-j={live ? "select" : undefined}>
          Select
        </span>
      </div>
      <div className={st.dock} data-j={live ? "dock" : undefined}>
        {children}
      </div>
    </div>
  );
}

/** A few words for each thing he does at his desk. */
const steps: [string, string][] = [
  ["print", "Print it."],
  ["fold", "Fold it with care."],
  ["seal", "Seal it."],
  ["send", "Send it."],
];

export function Story() {
  const root = useRef<HTMLElement>(null);
  const profile = useSheetProfile();

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const roomy = window.matchMedia("(min-height: 480px)");
    let dispose: (() => void) | undefined;
    // The pinned story is an enhancement. Reduced motion and very short
    // screens keep the stacked version that the server rendered.
    function apply() {
      dispose?.();
      dispose = undefined;
      if (reduced.matches || !roomy.matches) {
        node!.removeAttribute("data-live");
        return;
      }
      node!.setAttribute("data-live", "true");
      dispose = createStory(node!);
    }
    apply();
    reduced.addEventListener("change", apply);
    roomy.addEventListener("change", apply);
    // The engine keeps hold of the nodes it found when it started. If React
    // puts new ones in their place (part of the story mounting again), it
    // starts again with those, or the page would be parked on a node that
    // is no longer there.
    let again = 0;
    const hooked = (added: Node) =>
      added instanceof Element &&
      (added.hasAttribute("data-j") || added.querySelector("[data-j]") !== null);
    const swapped = new MutationObserver((records) => {
      if (!records.some((record) => Array.from(record.addedNodes).some(hooked)))
        return;
      window.clearTimeout(again);
      again = window.setTimeout(apply, 60);
    });
    swapped.observe(node, { childList: true, subtree: true });
    return () => {
      swapped.disconnect();
      window.clearTimeout(again);
      reduced.removeEventListener("change", apply);
      roomy.removeEventListener("change", apply);
      dispose?.();
      node.removeAttribute("data-live");
    };
  }, []);

  return (
    <section
      className={s.journey + " " + st.story}
      ref={root}
      id="main-content"
      aria-labelledby="hero-title"
    >
      <div className={s.track} data-j="track">
        <div className={s.stage + " " + st.stage} data-j="stage">
          <div className={st.strip} data-j="row">
            {/* One: his desk. */}
            <div className={st.scene + " " + st.sceneDesk} data-scene="desk">
              <div className={st.view}>
                <div className={st.shot} data-j="shot-desk">
                  <Image
                    src={DESK}
                    alt={DESK_ALT}
                    width={2752}
                    height={1536}
                    sizes="(max-aspect-ratio: 1/1) 180vw, 100vw"
                    loading="eager"
                    fetchPriority="high"
                  />
                  <Actor
                    who="him"
                    clips={["typing", "watching", "news"]}
                    className={st.actorHim}
                  />
                  <i className={st.leaves} aria-hidden="true" />
                  {/* The last lines of the page on his laptop, still being typed. */}
                  <span className={st.typing} data-j="laptop" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                  <i
                    className={st.restEnvelope}
                    data-j="rest-envelope"
                    aria-hidden="true"
                  />
                </div>
                <i className={st.wash} data-j="wash" aria-hidden="true" />
                <i className={st.dim} data-j="dim" aria-hidden="true" />
              </div>

              {/* The opening lines stand on the clear wall beside him: the
                  first part ends just above his chair, the rest hangs below. */}
              <article
                className={s.ch + " " + st.hero}
                data-ch="hero"
                data-at="0"
                data-on=""
              >
                <div className={st.heroTop + " " + s.rise}>
                  <Kicker>Career studio for students and early talent</Kicker>
                  <h1 id="hero-title">Your résumé has a long way to travel.</h1>
                  <p className={s.lede + " " + st.heroLede}>
                    You did the work. Now one page has to carry all of it to
                    someone who has never met you. Scroll, and send it off.
                  </p>
                </div>
                <div className={st.heroTail + " " + s.rise}>
                  <div className={s.actions}>
                    <Link className={home.primary} href="/studio">
                      Start with your résumé <ArrowUpRight size={18} />
                    </Link>
                    <a
                      className={st.repoLink}
                      href="https://github.com/Shashwatology/Tayo"
                    >
                      <Star size={17} aria-hidden="true" />
                      Star on GitHub
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  </div>
                  <p className={s.cue}>
                    <ArrowDown size={13} /> Scroll to send it
                  </p>
                </div>
              </article>

              {steps.map(([id, words]) => (
                <p
                  className={s.ch + " " + s.shout + " " + st.step + " " + s.rise}
                  data-ch={id}
                  aria-hidden="true"
                  key={id}
                >
                  <span>{words}</span>
                </p>
              ))}
            </div>

            {/* Two: the Tayo system. */}
            <div className={st.scene + " " + st.sceneTayo} data-scene="tayo">
              <div className={st.view}>
                {/* A sorting room with five desks: one for each agent. */}
                <div className={st.room}>
                  <Image
                    src={ROOM}
                    alt=""
                    width={2752}
                    height={1536}
                    sizes="(max-aspect-ratio: 1/1) 260vw, 100vw"
                  />
                </div>
                <i className={st.hush} aria-hidden="true" />
                {/* The light on each desk, laid over the same place. */}
                <div className={st.lights} aria-hidden="true">
                  {agents.map((agent) => (
                    <i
                      className={st.station}
                      data-j="station"
                      data-station={agent.id}
                      key={agent.id}
                    />
                  ))}
                </div>
              </div>
              {/* A dotted line from each agent's card down to its desk. */}
              <div className={st.drops} aria-hidden="true">
                {agents.map((agent) => (
                  <i data-j="drop" data-station={agent.id} key={agent.id} />
                ))}
              </div>
              <article
                className={s.ch + " " + st.agents}
                data-ch="agents"
                data-at="0.5"
              >
                <div
                  className={s.card + " " + st.sideCard + " " + s.rise}
                  data-j="sidecard"
                >
                  <AgentsCopy />
                  <p
                    className={s.status}
                    data-j="status"
                    data-lines={statusLines.join("|")}
                    aria-hidden="true"
                  >
                    {statusLines.at(-1)}
                  </p>
                  <a className={st.more} href="#agents">
                    What each agent does today <ArrowDown size={12} />
                  </a>
                </div>
                <div className={st.board}>
                  <AgentFlow live profile={profile} />
                </div>
                {/* On a wide stage the same line sits on the rail of the belt. */}
                <p className={st.caption} data-j="status" aria-hidden="true">
                  {statusLines.at(-1)}
                </p>
              </article>
            </div>

            {/* Three: her office, up and to the right. */}
            <div className={st.scene + " " + st.sceneOffice} data-scene="office">
              <div className={st.view}>
                <div className={st.shot} data-j="shot-office">
                  <Image
                    src={OFFICE}
                    alt={OFFICE_ALT}
                    width={2752}
                    height={1536}
                    sizes="(max-aspect-ratio: 1/1) 180vw, 100vw"
                  />
                  <Actor
                    who="her"
                    clips={["working", "reading", "pleased"]}
                    className={st.actorHer}
                  />
                  <i className={st.glow} data-j="glow" aria-hidden="true" />
                  {/* The page as it shows on her monitor. */}
                  <span className={st.onMonitor} data-j="monitor" aria-hidden="true">
                    <i />
                    <b />
                    <i />
                    <i />
                    <em />
                    <i />
                    <i />
                    <strong>Selected</strong>
                  </span>
                </div>
              </div>
              <div className={st.column}>
                <div className={st.words}>
                  <article
                    className={s.ch + " " + s.card + " " + s.rise}
                    data-ch="desk"
                    data-at="0.85"
                  >
                    <DeskCopy />
                  </article>
                </div>
                <Screen name={profile.name} role={profile.role} />
              </div>
            </div>
          </div>

          <p
            className={s.ch + " " + s.shout + " " + st.aloft + " " + s.rise}
            data-ch="aloft"
            aria-hidden="true"
          >
            <span>Same work.</span>
            <span>Now it speaks.</span>
          </p>

          <article
            className={s.ch + " " + s.card + " " + st.closing + " " + s.rise}
            data-ch="selected"
            data-at="0.94"
          >
            <SelectedCopy />
          </article>

          {/* What travels between the scenes. */}
          <div className={st.actors} data-j="actors" aria-hidden="true">
            <i className={st.shadow} data-j="cast" />
            <div className={st.envBack} data-j="env-back" />
            <Sheet profile={profile} live className={st.page} />
            <div className={st.envFront} data-j="env-front">
              <i className={st.envPocket} />
              <i className={st.envFlap} />
              <b className={st.envSeal}>
                <i>T.</i>
              </b>
              <span className={st.envTo}>
                To <b>Tayo</b>
              </span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={st.printer}
              data-j="printer"
              src="/landing/story/printer.webp"
              width={572}
              height={352}
              alt=""
            />
            <svg
              className={st.cursor}
              data-j="cursor"
              viewBox="0 0 18 18"
              aria-hidden="true"
            >
              <path
                d="M2 1.5v13l3.6-3.2 2.3 5.2 2.2-1-2.3-5.1h4.9z"
                fill="#fff"
                stroke="#1b201e"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          {/* The way the page went, drawn over the closing view. */}
          <svg className={st.route} data-j="route" aria-hidden="true">
            <defs>
              <mask
                id="tayo-route"
                maskUnits="userSpaceOnUse"
                x="-4000"
                y="-8000"
                width="40000"
                height="20000"
              >
                <path data-j="route-mask" />
              </mask>
            </defs>
            <g mask="url(#tayo-route)">
              <path className={st.routeBed} data-j="route-line" />
              <path className={st.routeDots} data-j="route-line" />
            </g>
          </svg>
          <p className={s.ping} data-j="ping" aria-hidden="true">
            <span>
              <CalendarCheck size={16} strokeWidth={1.7} />
              <span>
                <strong>Interview · Tue 10:30</strong>
                <small>Kept on your calendar</small>
              </span>
            </span>
          </p>

          <i className={s.grain} aria-hidden="true" />
          {/* Shown only when it takes keyboard focus. */}
          <a className={s.skipStory} href="#agents">
            Skip the story <ArrowDown size={12} />
          </a>
          <i className={s.progress} data-j="progress" aria-hidden="true" />
        </div>
      </div>

      {/* Reading-order version: no JavaScript, reduced motion, short screens. */}
      <div className={s.staticStory}>
        <article className={s.block}>
          <AgentsCopy />
          <AgentFlow />
          <Legend />
          <div className={s.pair} aria-hidden="true">
            <figure>
              <div className={s.mini}>
                <Sheet profile={profile} />
              </div>
              <figcaption>The page as it went in</figcaption>
            </figure>
            <ArrowRight size={22} strokeWidth={1.4} />
            <figure>
              <div className={s.mini + " " + s.miniNew}>
                <Sheet profile={profile} />
              </div>
              <figcaption>The page that came out</figcaption>
            </figure>
          </div>
        </article>
        <article className={s.block + " " + s.blockDesk}>
          <figure className={st.stillOffice}>
            <Image
              src={OFFICE}
              alt="Illustration: the hiring manager reads the new résumé on her computer screen. It carries a green stamp that reads Selected."
              width={2752}
              height={1536}
              sizes="(max-width: 760px) 92vw, 52vw"
            />
            <Screen
              name={profile.name}
              role={profile.role}
              className={st.stillScreen}
            >
              <Sheet profile={profile} />
            </Screen>
          </figure>
          <div className={s.blockCopy}>
            <DeskCopy />
            <div className={s.blockEnd}>
              <SelectedCopy />
            </div>
          </div>
        </article>
      </div>

      {/* Rough ink for the stamp. */}
      <svg className={s.defs} aria-hidden="true">
        <filter id="tayo-ink" x="-10%" y="-20%" width="120%" height="140%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.035 0.09"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.4 2.95"
            result="holes"
          />
          <feComposite in="SourceGraphic" in2="holes" operator="in" />
        </filter>
      </svg>
    </section>
  );
}
