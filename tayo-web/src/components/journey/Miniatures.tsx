import type { CSSProperties } from "react";
import type { Agent } from "./data";
import m from "./mini.module.css";

const cx = (...names: (string | false | undefined)[]) =>
  names.filter(Boolean).join(" ");
const at = (name: string, value: number) =>
  ({ [name]: value }) as CSSProperties;

/**
 * One small moving drawing per agent: what it does, in a few shapes.
 *
 * They are decoration and carry no facts or figures. Each one is drawn in its
 * finished state, so it reads correctly when nothing moves; the loops in
 * mini.module.css only run where motion is allowed and while the row is on
 * screen.
 */
export function AgentMini({ id }: { id: Agent["id"] }) {
  return (
    <div className={m.mini} data-mini={id} aria-hidden="true">
      <svg viewBox="0 0 160 96" focusable="false">
        {id === "research" && <Research />}
        {id === "resume" && <Resume />}
        {id === "outreach" && <Outreach />}
        {id === "scheduler" && <Scheduler />}
        {id === "prep" && <Prep />}
      </svg>
    </div>
  );
}

/** Postings are read top to bottom; two are kept. */
function Research() {
  const titles = [70, 58, 76, 64];
  const places = [40, 46, 34, 50];
  return (
    <>
      {titles.map((width, row) => {
        const kept = row === 1 || row === 3;
        return (
          <g
            key={row}
            className={cx(m.post, kept ? m.keep : m.drop)}
            style={at("--r", row)}
            transform={"translate(0 " + (14 + row * 18) + ")"}
          >
            <rect className={m.logo} x="14" y="0" width="12" height="12" rx="2.5" />
            <rect className={m.ink} x="32" y="1" width={width} height="4" rx="2" />
            <rect className={m.soft} x="32" y="8" width={places[row]} height="3" rx="1.5" />
            {kept && <path className={m.tick} d="M132 6.6l3.2 3.2 6.4-7.2" />}
          </g>
        );
      })}
      <rect className={m.scan} x="8" y="12" width="144" height="16" rx="3" />
    </>
  );
}

/** The line that proves the most moves to the top and is underlined. */
function Resume() {
  return (
    <>
      <rect className={m.page} x="42" y="6" width="76" height="84" rx="3" />
      <rect className={m.strong} x="52" y="14" width="34" height="5" rx="2.5" />
      <g className={m.proof}>
        <rect className={m.mark} x="49" y="26" width="62" height="12" rx="2" />
        <rect className={m.strong} x="54" y="30.2" width="44" height="3.6" rx="1.8" />
      </g>
      <path className={m.pen} d="M52 42c15-2.6 35-2.4 57-.3" />
      <g className={m.shift}>
        <rect className={m.ink} x="52" y="49" width="54" height="3.6" rx="1.8" />
        <rect className={m.ink} x="52" y="59" width="46" height="3.6" rx="1.8" />
        <rect className={m.ink} x="52" y="69" width="50" height="3.6" rx="1.8" />
      </g>
      <rect className={m.soft} x="52" y="79" width="30" height="3" rx="1.5" />
    </>
  );
}

/** An email is drafted, then it waits. Nothing is sent. */
function Outreach() {
  const lines = [84, 92, 58];
  return (
    <>
      <rect className={m.page} x="22" y="8" width="116" height="80" rx="4" />
      <rect className={m.soft} x="32" y="17" width="12" height="4" rx="2" />
      <rect className={m.chip} x="49" y="15" width="40" height="8" rx="4" />
      <path className={m.rule} d="M32 29h96" />
      {lines.map((width, k) => (
        <rect
          key={k}
          className={cx(m.ink, m.type)}
          style={at("--k", k)}
          x="32"
          y={36 + k * 9}
          width={width}
          height="4"
          rx="2"
        />
      ))}
      <g className={m.yes}>
        <rect className={m.yesBox} x="32" y="66.5" width="64" height="14" rx="3" />
        <text className={m.yesText} x="64" y="76.2" textAnchor="middle">
          YOUR YES?
        </text>
      </g>
    </>
  );
}

/** A free slot is found and the interview is put in it. */
function Scheduler() {
  const cells: [number, number][] = [];
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 5; col++) cells.push([col, row]);
  return (
    <>
      <rect className={m.page} x="20" y="8" width="120" height="80" rx="4" />
      {[0, 1, 2, 3, 4].map((col) => (
        <rect
          key={col}
          className={m.soft}
          x={30 + col * 21}
          y="16"
          width="13"
          height="3"
          rx="1.5"
        />
      ))}
      {cells.map(([col, row]) => (
        <rect
          key={col + "-" + row}
          className={m.cell}
          x={28 + col * 21}
          y={26 + row * 18}
          width="17"
          height="13"
          rx="2.5"
        />
      ))}
      <g className={m.slot}>
        <rect className={m.slotBox} x="49" y="44" width="17" height="13" rx="2.5" />
        <path className={m.slotTick} d="M53.4 50.6l2.7 2.7 5.2-5.8" />
      </g>
      <rect className={m.seek} x="27" y="25" width="19" height="15" rx="3.2" />
    </>
  );
}

/** One question card after another. */
function Prep() {
  return (
    <>
      <g transform="rotate(-7 80 50)">
        <rect className={m.back} x="44" y="16" width="72" height="64" rx="4" />
      </g>
      <g transform="rotate(4 80 50)">
        <rect className={m.back} x="44" y="16" width="72" height="64" rx="4" />
      </g>
      <g className={m.flip}>
        <rect className={m.page} x="44" y="16" width="72" height="64" rx="4" />
        <g className={m.faceA}>
          <text className={m.ask} x="53" y="45">
            ?
          </text>
          <rect className={m.strong} x="54" y="54" width="48" height="4" rx="2" />
          <rect className={m.ink} x="54" y="63" width="34" height="4" rx="2" />
        </g>
        <g className={m.faceB}>
          <text className={m.ask} x="53" y="45">
            ?
          </text>
          <rect className={m.strong} x="54" y="54" width="38" height="4" rx="2" />
          <rect className={m.ink} x="54" y="63" width="50" height="4" rx="2" />
          <rect className={m.ink} x="54" y="71" width="26" height="4" rx="2" />
        </g>
      </g>
    </>
  );
}
