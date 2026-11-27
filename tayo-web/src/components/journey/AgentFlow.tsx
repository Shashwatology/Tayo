import {
  agents,
  leadAgent,
  statusLabel,
  type SheetProfile,
} from "./data";
import s from "./journey.module.css";

/**
 * The five-agent flowchart. In the pinned story (`live`) the scroll engine
 * lights each card in turn, the résumé sits in the slot beneath, and each
 * agent's work appears beside it. The reading-order version shows the same
 * chart with every card done.
 */
export function AgentFlow({
  live = false,
  profile,
}: {
  live?: boolean;
  profile?: SheetProfile;
}) {
  const hook = (name: string) => (live ? name : undefined);
  return (
    <div className={s.flow}>
      <div className={s.hub} data-j={hook("hub")} data-state="done">
        <b className={s.mono} aria-hidden="true">
          T<i>.</i>
        </b>
        <span className={s.hubText}>
          <strong>{leadAgent.name}</strong>
          <small>{leadAgent.short}</small>
        </span>
        <span className={s.dot} data-status={leadAgent.status}>
          <span className={s.srOnly}>{statusLabel[leadAgent.status]}</span>
        </span>
      </div>
      <ol className={s.agents} data-j={hook("agents")}>
        {agents.map((agent, index) => (
          <li
            className={s.agent}
            key={agent.id}
            data-j={hook("agent")}
            data-state="done"
          >
            <span className={s.agentTop}>
              <span className={s.num} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <agent.icon size={15} strokeWidth={1.6} aria-hidden="true" />
              <span className={s.dot} data-status={agent.status}>
                <span className={s.srOnly}>{statusLabel[agent.status]}</span>
              </span>
            </span>
            <strong>{agent.name}</strong>
            <span className={s.agentLine}>{agent.short}</span>
            <span className={s.tools}>
              {agent.tools.map((tool) => (
                <i key={tool}>{tool}</i>
              ))}
            </span>
          </li>
        ))}
      </ol>

      {live && profile && (
        <div className={s.bench} aria-hidden="true">
          {/* The scroll engine parks the résumé here. */}
          <div className={s.slot} data-j="slot" />
          <div
            className={s.art + " " + s.artRole}
            data-j="art"
            data-art="0"
            data-state="on"
          >
            <small>01 · Role found</small>
            <strong>{profile.role}</strong>
            <span>Sample role. Every match links to the posting.</span>
          </div>
          <div
            className={s.art + " " + s.artMail}
            data-j="art"
            data-art="2"
            data-state="on"
          >
            <small>03 · Email draft</small>
            <strong>{profile.subject}</strong>
            <span className={s.waiting}>Waiting for your yes</span>
          </div>
          <div
            className={s.art + " " + s.artDate}
            data-j="art"
            data-art="3"
            data-state="on"
          >
            <small>04 · Interview</small>
            <strong>Tue · 10:30</strong>
            <span>On your calendar once you confirm.</span>
          </div>
          <div
            className={s.art + " " + s.artPrep}
            data-j="art"
            data-art="4"
            data-state="on"
          >
            <small>05 · Practise</small>
            {profile.questions.map((question) => (
              <span className={s.question} key={question}>
                {question}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
