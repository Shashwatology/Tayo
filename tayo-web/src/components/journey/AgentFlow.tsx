"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  agents,
  leadAgent,
  statusLabel,
  type Agent,
  type SheetProfile,
} from "./data";
import { AgentMini } from "./Miniatures";
import { BEATS } from "./story-engine";
import s from "./journey.module.css";
import fx from "./flowfx.module.css";

const cx = (...names: (string | false | undefined)[]) =>
  names.filter(Boolean).join(" ");

/**
 * What each agent has to show once it has had its turn: a label and the
 * thing itself, in the words of the notes pinned beside the page.
 */
const leftBy = (profile: SheetProfile): Record<Agent["id"], [string, string]> => ({
  research: ["Sample role", profile.role],
  resume: ["Page rebuilt", "your proof comes first"],
  outreach: ["Email drafted", "waiting for your yes"],
  scheduler: ["Interview", "Tue · 10:30, once you confirm"],
  prep: ["Practice set", "two questions from this role"],
});

/**
 * What an agent pins under its card once it has had its turn. The résumé
 * agent pins nothing: its work is the page itself. `data-art` is the agent's
 * place in the five, which is how the engine knows when to show the note.
 */
function Pinned({
  id,
  index,
  profile,
}: {
  id: Agent["id"];
  index: number;
  profile: SheetProfile;
}) {
  const note = (children: ReactNode) => (
    <div
      className={cx(s.art, fx.note)}
      data-j="art"
      data-art={index}
      data-state="on"
      aria-hidden="true"
    >
      {children}
    </div>
  );
  if (id === "research")
    return note(
      <>
        <small>01 · Sample role</small>
        <strong className={fx.key}>{profile.role}</strong>
        <span className={cx(fx.sub, s.artMore)}>
          Every match links to the posting.
        </span>
      </>,
    );
  if (id === "outreach")
    return note(
      <>
        <small>03 · Email draft</small>
        <strong className={cx(fx.key, s.subject)}>{profile.subject}</strong>
        <span className={cx(s.waiting, fx.sub, fx.wait)}>
          Waiting for your yes
        </span>
      </>,
    );
  if (id === "scheduler")
    return note(
      <>
        <small>04 · Interview</small>
        <strong className={fx.key}>Tue · 10:30</strong>
        <span className={fx.sub}>On your calendar once you confirm.</span>
      </>,
    );
  if (id === "prep")
    return note(
      <>
        <small>05 · Practise</small>
        {profile.questions.map((question, at) => (
          <span
            className={cx(s.question, fx.sub, fx.q, at > 0 && s.artMore)}
            key={question}
          >
            {question}
          </span>
        ))}
      </>,
    );
  return null;
}

/**
 * The five-agent flowchart. In the pinned story (`live`) the scroll engine
 * lights each card in turn, the résumé sits in its slot, and on a wide stage
 * each agent's work is pinned under its card. The reading-order version shows
 * the same chart with every card done.
 *
 * What moves while the story runs (pulses on the connectors, a card's own
 * progress, the notes being pinned up) is styled in flowfx.module.css and
 * only exists when `live`.
 *
 * In the story each card can also be pointed at and pressed: pointing shows a
 * small drawing of what that agent does and lights its desk in the room
 * behind (the story reads `data-peek`), and pressing scrolls to its turn.
 *
 * Where the chart is a list beside the page there is no room for the notes,
 * so each row carries the words itself: what the agent does, and after its
 * turn, what it has to show for it.
 */
export function AgentFlow({
  live = false,
  profile,
}: {
  live?: boolean;
  profile?: SheetProfile;
}) {
  const hook = (name: string) => (live ? name : undefined);
  const root = useRef<HTMLDivElement>(null);
  const [peeked, setPeeked] = useState<Agent["id"] | null>(null);
  const left = live && profile ? leftBy(profile) : null;

  function peek(id: Agent["id"] | null) {
    setPeeked(id);
    const story = root.current?.closest<HTMLElement>("[data-live]");
    if (!story) return;
    if (id) story.dataset.peek = id;
    else delete story.dataset.peek;
  }
  /** Scroll the story to the middle of one agent's turn. */
  function playTurn(index: number) {
    const track = root.current?.closest<HTMLElement>('[data-j="track"]');
    const stage = root.current?.closest<HTMLElement>('[data-j="stage"]');
    if (!track || !stage) return;
    const sticky = parseFloat(getComputedStyle(stage).top) || 0;
    const at = BEATS.agentsStart + (index + 0.62) * BEATS.agentStep;
    window.scrollTo({
      top:
        window.scrollY +
        track.getBoundingClientRect().top -
        sticky +
        at * (track.offsetHeight - stage.offsetHeight),
      behavior: "smooth",
    });
  }

  // With a mouse, the chart and the notes shift a few pixels against each
  // other as the pointer moves, like paper pinned at different depths.
  useEffect(() => {
    const node = root.current;
    if (!live || !node) return;
    if (
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const stage = node.closest<HTMLElement>('[data-j="stage"]');
    const chapter = node.closest<HTMLElement>("[data-ch]");
    if (!stage) return;

    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      node.style.setProperty("--px", x.toFixed(3));
      node.style.setProperty("--py", y.toFixed(3));
    };
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onMove = (event: PointerEvent) => {
      if (chapter && !chapter.hasAttribute("data-on")) return;
      x = Math.max(-1, Math.min(1, (event.clientX / window.innerWidth) * 2 - 1));
      y = Math.max(-1, Math.min(1, (event.clientY / window.innerHeight) * 2 - 1));
      ask();
    };
    const onLeave = () => {
      x = 0;
      y = 0;
      ask();
    };
    stage.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
      node.style.removeProperty("--px");
      node.style.removeProperty("--py");
    };
  }, [live]);

  return (
    <div className={cx(s.flow, live && fx.live)} data-j={hook("flow")} ref={root}>
      <div className={cx(s.hub, fx.hub)} data-j={hook("hub")} data-state="done">
        <b className={cx(s.mono, fx.mono)} aria-hidden="true">
          T<i>.</i>
        </b>
        <span className={s.hubText}>
          <strong>{leadAgent.name}</strong>
          <small>{leadAgent.short}</small>
        </span>
        {live && (
          <span className={fx.think} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        <span
          className={cx(s.dot, fx.hubDot)}
          data-status={leadAgent.status}
          role="img"
          aria-label={statusLabel[leadAgent.status]}
        />
        {live && <i className={fx.hubBar} aria-hidden="true" />}
      </div>
      <ol className={cx(s.agents, fx.agents)} data-j={hook("agents")}>
        {agents.map((agent, index) => (
          <li
            className={cx(s.agent, fx.agent)}
            key={agent.id}
            data-j={hook("agent")}
            data-state="done"
            onPointerEnter={live ? () => peek(agent.id) : undefined}
            onPointerLeave={live ? () => peek(null) : undefined}
            onFocus={live ? () => peek(agent.id) : undefined}
            onBlur={live ? () => peek(null) : undefined}
          >
            <span className={s.agentTop}>
              <span className={s.num} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <agent.icon
                className={fx.icon}
                size={15}
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span
                className={cx(s.dot, fx.dot)}
                data-status={agent.status}
                role="img"
                aria-label={statusLabel[agent.status]}
              />
            </span>
            <strong>{agent.name}</strong>
            <span className={s.agentLine}>{agent.short}</span>
            {left && (
              <span className={s.agentDid} aria-hidden="true">
                <b>{left[agent.id][0]}</b>
                {left[agent.id][1]}
              </span>
            )}
            <span
              className={cx(s.tools, fx.tools)}
              data-n={agent.tools.length}
            >
              {agent.tools.map((tool) => (
                <i className={fx.chip} key={tool}>
                  {tool}
                </i>
              ))}
            </span>
            {live && (
              <>
                <button
                  type="button"
                  className={fx.turn}
                  onClick={() => playTurn(index)}
                  aria-label={"Show the " + agent.name + " at work"}
                />
                <span className={fx.peek} data-fx="" aria-hidden="true">
                  <span data-play={peeked === agent.id ? "" : undefined}>
                    <AgentMini id={agent.id} />
                  </span>
                  <em>{agent.approval}</em>
                </span>
                <i className={fx.bar} aria-hidden="true" />
                <span className={fx.wires} aria-hidden="true">
                  <span className={fx.wireIn}>
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className={fx.wireOut}>
                    <i />
                    <i />
                    <i />
                  </span>
                </span>
                <svg
                  className={fx.check}
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  focusable="false"
                >
                  <circle cx="8" cy="8" r="7.3" />
                  <path d="M4.7 8.3l2.2 2.3 4.5-5" />
                </svg>
              </>
            )}
            {live && profile && (
              <Pinned id={agent.id} index={index} profile={profile} />
            )}
          </li>
        ))}
      </ol>

      {live && profile && (
        <div className={s.bench} data-j="bench" aria-hidden="true">
          <i className={fx.halo} />
          {/* The scroll engine parks the résumé here. */}
          <div className={s.slot} data-j="slot" />
        </div>
      )}
    </div>
  );
}
