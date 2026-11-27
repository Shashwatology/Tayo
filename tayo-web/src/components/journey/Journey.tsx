"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarCheck } from "lucide-react";
import { FilmButton } from "@/components/editorial/Interactions";
import home from "@/components/editorial/home.module.css";
import { AgentFlow } from "./AgentFlow";
import { agents } from "./data";
import { createJourney } from "./engine";
import { useSheetProfile } from "./profile";
import { Sheet } from "./Sheet";
import s from "./journey.module.css";

const ART = "/landing/journey/building.webp";
const ART_ALT =
  "Illustration of a two-storey building. Upstairs a student stands on a balcony with one hand held out. Downstairs an interviewer sits at a wooden desk, looking up with an open hand.";

/** The path the sheet takes through the building, in artwork pixels. */
const TRAIL =
  "M432 190C620 150 760 330 640 470S500 640 600 700 720 1000 600 1160 520 1300 560 1352";

/** Lines shown beside the flowchart as the story moves through the agents. */
const statusLines = [
  "The page is on its way",
  "Lead agent · reads every line of your page",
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
      <Kicker>How the agents work</Kicker>
      <h2>It doesn’t travel alone.</h2>
      <p className={s.sub}>
        Five agents take the page in turn. Each does one job, shows where its
        facts came from and waits for you before anything is sent.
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
      <Kicker>The other side of the table</Kicker>
      <h2>Someone picks it up.</h2>
      <p className={s.sub}>
        She has a tall pile and a short morning. She stops on the third line,
        because this time the proof is where she can see it.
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
        That mark is always a person’s decision. Tayo’s job is to make sure
        your real work is what she sees.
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

export function Journey() {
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
      dispose = createJourney(node!);
    }
    apply();
    reduced.addEventListener("change", apply);
    roomy.addEventListener("change", apply);
    return () => {
      reduced.removeEventListener("change", apply);
      roomy.removeEventListener("change", apply);
      dispose?.();
      node.removeAttribute("data-live");
    };
  }, []);

  return (
    <section
      className={s.journey}
      ref={root}
      id="main-content"
      aria-labelledby="hero-title"
    >
      <div className={s.track} data-j="track">
        <div className={s.stage} data-j="stage">
          <div className={s.rig}>
            <div className={s.plane + " " + s.world} data-j="world">
              <Image
                src={ART}
                alt={ART_ALT}
                width={2048}
                height={3072}
                sizes="(max-aspect-ratio: 1/1) max(100vw, calc((100svh - 364px) * 1.6)), 100vw"
                loading="eager"
                fetchPriority="high"
              />
              {/* The two people are redrawn here so they can move a little. */}
              <canvas
                className={s.puppet + " " + s.puppetBoy}
                data-j="puppet-boy"
                aria-hidden="true"
              />
              <canvas
                className={s.puppet + " " + s.puppetReader}
                data-j="puppet-reader"
                aria-hidden="true"
              />
              {/*
                Each arm again as moving parts: a plate of clean wall over the
                arm in the picture, then the arm itself, jointed.
              */}
              <div className={s.limbs} data-j="limbs-boy" aria-hidden="true">
                <Image
                  className={s.plateStudent}
                  src="/landing/journey/plate-student.webp"
                  width={350}
                  height={118}
                  alt=""
                  loading="eager"
                  unoptimized
                />
                <div className={s.armStudent} data-j="arm-student">
                  <Image
                    className={s.forearmStudent}
                    data-j="forearm-student"
                    src="/landing/journey/forearm-student.webp"
                    width={228}
                    height={66}
                    alt=""
                    loading="eager"
                    unoptimized
                  />
                  <Image
                    className={s.upperStudent}
                    src="/landing/journey/upperarm-student.webp"
                    width={192}
                    height={108}
                    alt=""
                    loading="eager"
                    unoptimized
                  />
                </div>
              </div>
              <div className={s.limbs} data-j="limbs-reader" aria-hidden="true">
                <Image
                  className={s.plateReader}
                  src="/landing/journey/plate-hr.webp"
                  width={338}
                  height={232}
                  alt=""
                  unoptimized
                />
                <i className={s.reachShadow} data-j="reach-shadow" />
                <div className={s.armReader} data-j="arm-hr">
                  <Image
                    className={s.forearmReader}
                    src="/landing/journey/forearm-hr.webp"
                    width={224}
                    height={172}
                    alt=""
                    unoptimized
                  />
                  <Image
                    className={s.handReader}
                    data-j="hand-hr"
                    src="/landing/journey/hand-hr.webp"
                    width={170}
                    height={100}
                    alt=""
                    unoptimized
                  />
                </div>
              </div>
              <i className={s.light} aria-hidden="true" />
              <svg
                className={s.trail}
                data-j="trail"
                viewBox="0 0 1024 1536"
                aria-hidden="true"
              >
                <defs>
                  <mask id="tayo-trail" maskUnits="userSpaceOnUse">
                    <path className={s.trailMask} d={TRAIL} pathLength="1" />
                  </mask>
                </defs>
                <path
                  className={s.trailDots}
                  d={TRAIL}
                  mask="url(#tayo-trail)"
                />
              </svg>
            </div>
            <div className={s.wash} data-j="wash" aria-hidden="true" />

            <article
              className={s.ch + " " + s.chHero + " " + s.rise}
              data-ch="hero"
              data-at="0"
              data-on=""
            >
              <Kicker>Career studio for students and early talent</Kicker>
              <h1 id="hero-title">Your résumé has a long way to travel.</h1>
              <p className={s.lede}>
                You did the work. Now one page has to carry all of it to
                someone who has never met you. Scroll, and let it go.
              </p>
              <div className={s.actions}>
                <Link className={home.primary} href="/studio">
                  Start with your résumé <ArrowUpRight size={18} />
                </Link>
                <FilmButton />
              </div>
              <p className={s.cue}>
                <ArrowDown size={13} /> Scroll to let go
              </p>
            </article>

            <p
              className={s.ch + " " + s.shout + " " + s.shoutGo + " " + s.rise}
              data-ch="letgo"
              aria-hidden="true"
            >
              <span>Let go.</span>
            </p>

            <article
              className={s.ch + " " + s.chAgents}
              data-ch="agents"
              data-at="0.36"
            >
              <div
                className={s.card + " " + s.sideCard + " " + s.rise}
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
                <Legend />
              </div>
              <div className={s.board}>
                <AgentFlow live profile={profile} />
              </div>
            </article>

            <p
              className={
                s.ch + " " + s.shout + " " + s.shoutAloft + " " + s.rise
              }
              data-ch="aloft"
              aria-hidden="true"
            >
              <span>Same work.</span>
              <span>Now it speaks.</span>
            </p>

            <article
              className={s.ch + " " + s.chDesk + " " + s.card + " " + s.rise}
              data-ch="desk"
              data-at="0.84"
            >
              <DeskCopy />
            </article>

            <article
              className={s.ch + " " + s.chDesk + " " + s.card + " " + s.rise}
              data-ch="selected"
              data-at="0.94"
            >
              <SelectedCopy />
            </article>

            <div
              className={s.plane + " " + s.actors}
              data-j="actors"
              aria-hidden="true"
            >
              <i className={s.cast} data-j="cast" />
              <i className={s.shadow} data-j="shadow" />
              <Sheet profile={profile} live />
              <Image
                className={s.thumbStudent}
                data-j="thumb-student"
                src="/landing/journey/thumb-student.webp"
                width={74}
                height={36}
                alt=""
                loading="eager"
                unoptimized
              />
              <Image
                className={s.thumbReader}
                data-j="thumb-hr"
                src="/landing/journey/thumb-hr.webp"
                width={76}
                height={46}
                alt=""
                unoptimized
              />
              <div className={s.stamper} data-j="stamper">
                <i />
                <b />
              </div>
            </div>

            <p className={s.say} data-j="say-boy" aria-hidden="true">
              <span />
            </p>
            <p
              className={s.say + " " + s.sayLeft}
              data-j="say-reader"
              aria-hidden="true"
            >
              <span />
            </p>
            <p className={s.ping} data-j="ping" aria-hidden="true">
              <span>
                <CalendarCheck size={16} strokeWidth={1.7} />
                <span>
                  <strong>Interview · Tue 10:30</strong>
                  <small>Kept on your calendar</small>
                </span>
              </span>
            </p>
          </div>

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
          <figure className={s.still}>
            <div className={s.plane + " " + s.world}>
              <Image
                src={ART}
                alt="Illustration: the interviewer at her desk holds the new résumé. It carries a green stamp that reads Selected."
                width={2048}
                height={3072}
                sizes="(max-width: 760px) 92vw, 52vw"
              />
            </div>
            <div className={s.plane + " " + s.actors} aria-hidden="true">
              <Sheet profile={profile} className={s.sheetRead} />
              <Image
                className={s.thumbReader}
                src="/landing/journey/thumb-hr.webp"
                width={76}
                height={46}
                alt=""
                unoptimized
              />
            </div>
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
