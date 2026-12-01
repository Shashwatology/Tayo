"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  AudioLines,
  Check,
  Copy,
  Download,
  FileText,
  ShieldCheck,
} from "lucide-react";
import {
  accountHeaders,
  firebaseReady,
  useTayoAccount,
} from "@/lib/account/client";
import {
  newRoom,
  probes,
  reportText,
  transition,
  type Action,
  type Actor,
  type Room,
} from "@/lib/shield/model";
import home from "@/components/editorial/home.module.css";
import styles from "./shield.module.css";

type Connection = { id: string; key?: string };
async function cloud(c: Connection, method = "GET", body?: unknown) {
  const auth: Record<string, string> = c.key
    ? { "x-tayo-invite": c.key }
    : await accountHeaders();
  const response = await fetch("/api/shield/" + c.id, {
    method,
    headers: { ...auth, "Content-Type": "application/json" },
    cache: "no-store",
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "The room could not be reached.");
  return data;
}
const phases = ["Consent", "Preflight", "Interview", "Report"];
const explanation = (err: unknown) =>
  err instanceof Error ? err.message : "This action could not be completed.";

export default function ShieldRoom() {
  const { user, loading } = useTayoAccount();
  const [room, setRoom] = useState<Room | null>(null);
  const [connection, connect] = useState<Connection | null>(null);
  const [role, setRole] = useState("Software engineer");
  const [mode, setMode] = useState<Room["mode"]>("browser");
  const [meeting, setMeeting] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [observerAvailable, setObserverAvailable] = useState(false);
  const [confirmDelete, confirm] = useState(false);
  const [initial, setInitial] = useState(true);
  const file = useRef<HTMLInputElement>(null);
  const actor: Actor = connection?.key ? "candidate" : "host";

  useEffect(() => {
    function readInvitation() {
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const id = fragment.get("room");
      const key = fragment.get("key");
      setRoom(null);
      setLink("");
      setMeeting("");
      connect(id && /^[a-zA-Z0-9]{20}$/.test(id) ? {id, ...(key ? {key} : {})} : null);
      setInitial(false);
    }
    const frame = window.requestAnimationFrame(readInvitation);
    window.addEventListener("hashchange",readInvitation);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange",readInvitation);
    };
  }, []);
  useEffect(() => {
    if (!connection || (!connection.key && loading)) return;
    let alive = true;
    async function refresh() {
      try {
        const data = await cloud(connection!);
        if (alive) {
          setRoom(data.room);
          setMeeting(data.meeting || "");
          setObserverAvailable(!!data.observerAvailable);
        }
      } catch (error) {
        if (alive) {
          setMessage(explanation(error));
          setRoom(null);
          setMeeting("");
        }
      }
    }
    void refresh();
    const tick = window.setInterval(refresh, 10000);
    return () => {
      alive = false;
      window.clearInterval(tick);
    };
  }, [connection, loading]);

  async function handle(fn: () => void | Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage(explanation(e));
    } finally {
      setBusy(false);
    }
  }
  async function create(shared: boolean) {
    if (!role.trim()) throw new Error("Enter an interview role.");
    if (!shared) {
      setRoom(newRoom(role, mode));
      setMeeting("");
      return;
    }
    const response = await fetch("/api/shield", {
      method: "POST",
      headers: {
        ...(await accountHeaders()),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role, mode, meeting }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    setRoom(data.room);
    connect({ id: data.id });
    history.replaceState(null, "", "#room=" + data.id);
    setLink(
      window.location.origin + "/shield#room=" + data.id + "&key=" + data.token,
    );
  }
  async function act(as: Actor, action: Action) {
    if (!room) return;
    if (connection) {
      const data = await cloud(connection, "PATCH", action);
      setRoom(data.room);
      setMeeting(data.meeting || "");
      setObserverAvailable(!!data.observerAvailable);
      if (data.notice) setMessage(data.notice);
    } else setRoom(transition(room, as, action));
  }
  function reset() {
    connect(null);
    setRoom(null);
    setLink("");
    setMeeting("");
    confirm(false);
    history.replaceState(null, "", "/shield");
  }
  function download() {
    if (!room) return;
    const url = URL.createObjectURL(
      new Blob([reportText(room)], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "tayo-interview-record.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const canHost = !connection || actor === "host";
  const canConsent = !connection || actor === "candidate";
  const step = !room?.consent
    ? 0
    : room.stage === "closed"
      ? 3
      : room.stage === "live"
        ? 2
        : 1;
  return (
    <div className={styles.shell}>
      <header className={styles.nav}>
        {/* The site's wordmark: the homepage's own markup and rule, so there is one drawing of it. */}
        <Link className={home.brand} href="/" aria-label="Tayo home">
          Tayo<span aria-hidden="true">.</span>
        </Link>
        <Link href="/studio">
          Candidate studio <ArrowUpRight size={14} />
        </Link>
      </header>
      <main className={styles.main}>
        <div className={styles.heading}>
          <div>
            <div className={styles.kicker}>
              <ShieldCheck size={17} /> For hiring teams
            </div>
            <h1>
              InterviewShield<span>.</span>
            </h1>
          </div>
          <p>
            A shared record of consent, preflight checks and the questions
            behind a hiring decision.
          </p>
        </div>
        {message && (
          <p className={styles.notice} role="status">
            {message}
          </p>
        )}
        {!room && connection ? (
          <section className={styles.card}>
            <h2>Opening interview room</h2>
            <p>{message || "Checking room access…"}</p>
            <button onClick={reset}>Return to session setup</button>
          </section>
        ) : !room ? (
          <div className={styles.columns}>
            <section className={styles.card}>
              <h2>Set up an interview</h2>
              <p>Choose the format your candidate will see.</p>
              <label>
                Interview role
                <input
                  value={role}
                  maxLength={100}
                  onChange={(e) => setRole(e.target.value)}
                />
              </label>
              <fieldset>
                <legend>Preflight method</legend>
                {(["browser", "desktop"] as const).map((value) => (
                  <label className={styles.option} key={value}>
                    <input
                      type="radio"
                      checked={mode === value}
                      onChange={() => setMode(value)}
                    />
                    <span>
                      <strong>
                        {value === "browser"
                          ? "Browser session"
                          : "Desktop preflight"}
                      </strong>
                      <small>
                        {value === "browser"
                          ? "Candidate consent and interviewer-led review."
                          : "Candidate uploads a recent app-name check from their own device. It is self-reported and not signed."}
                      </small>
                    </span>
                  </label>
                ))}
              </fieldset>
              {user && (
                <label>
                  Meeting link (optional)
                  <input
                    type="url"
                    placeholder="Google Meet, Zoom or Teams"
                    value={meeting}
                    onChange={(e) => setMeeting(e.target.value)}
                  />
                </label>
              )}
              <div className={styles.actions}>
                <button
                  disabled={busy || initial}
                  onClick={() => handle(() => create(false))}
                >
                  Rehearse on this device <ArrowUpRight size={16} />
                </button>
                {user ? (
                  <button
                    className={styles.secondary}
                    disabled={busy}
                    onClick={() => handle(() => create(true))}
                  >
                    Create shared room
                  </button>
                ) : firebaseReady ? (
                  <Link href="/login?next=/shield">Sign in to host</Link>
                ) : null}
              </div>
              <small>
                {user
                  ? "Shared rooms require pilot host access."
                  : "Rehearsals run in this tab. Shared rooms require a configured pilot account."}
              </small>
            </section>
            <aside className={styles.dark}>
              <AudioLines size={45} />
              <h2>
                What the{" "}
                <br />
                candidate sees.
              </h2>
              <ol>
                <li>
                  <strong>A clear invitation</strong>
                  <p>
                    The candidate sees what is collected, and why, before
                    agreeing, and can decline. In a shared room only the
                    interviewer can delete the record.
                  </p>
                </li>
                <li>
                  <strong>A defined preflight</strong>
                  <p>
                    Desktop mode checks a short list of application names on the
                    candidate’s device. The candidate runs the check and uploads
                    its report. The report is not signed, so it is the
                    candidate’s own statement and not proof.
                  </p>
                </li>
                <li>
                  <strong>The same record</strong>
                  <p>
                    Both participants can read the timeline and download a copy.
                  </p>
                </li>
              </ol>
            </aside>
          </div>
        ) : (
          <>
            <div className={styles.roomTitle}>
              <div>
                <small>
                  {connection ? actor + " view" : "Single-device rehearsal"}
                </small>
                <h2>{room.role}</h2>
              </div>
              <span>{room.stage}</span>
            </div>
            <ol className={styles.steps}>
              {phases.map((name, i) => (
                <li
                  key={name}
                  data-active={i === step}
                  aria-current={i === step ? "step" : undefined}
                >
                  {i < step ? <Check size={15} /> : <span>{i + 1}</span>} {name}
                </li>
              ))}
            </ol>
            {link && (
              <div className={styles.invite}>
                <label>
                  Private candidate invitation
                  <input
                    readOnly
                    value={link}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                </label>
                <button
                  onClick={() =>
                    handle(async () => {
                      await navigator.clipboard.writeText(link);
                      setMessage("Invitation copied.");
                    })
                  }
                >
                  <Copy size={15} />
                  Copy link
                </button>
              </div>
            )}
            <div className={styles.columns}>
              <section className={styles.card}>
                {!room.consent ? (
                  <>
                    <h2>Candidate consent</h2>
                    <p>
                      {room.mode === "desktop"
                          ? "The shared record includes your device platform, the check time and listed app matches. If you enable extra observations in the checker, it also reports a count of capture-restricted windows and whether a virtual audio input was recognized. Many legitimate tools use these settings."
                        : "This browser session records your consent and the interviewer’s selected follow-up questions."}{" "}
                      Both participants can read the timeline. Shared-room
                      access expires after seven days.{" "}
                      {connection
                        ? "Only the interviewer can delete the room before then. Ask them if you want it removed."
                        : "In a shared room only the interviewer can delete the record. This rehearsal stays in this tab and can be deleted at any time."}
                    </p>
                    {connection && (
                      <p>
                        A pilot host may invite a visible meeting observer. It
                        records join and leave events with audio and video
                        recording disabled.
                      </p>
                    )}
                    {canConsent ? (
                      <button
                        disabled={busy}
                        onClick={() =>
                          handle(() => act("candidate", { type: "consent" }))
                        }
                      >
                        I agree to this session
                      </button>
                    ) : (
                      <small>
                        Waiting for the candidate to review the invitation.
                      </small>
                    )}
                  </>
                ) : (
                  <>
                    <h2>
                      {room.stage === "closed"
                        ? "Session report"
                        : room.stage === "live"
                          ? "Interview prompts"
                          : "Preflight review"}
                    </h2>
                    {room.stage !== "closed" && room.mode === "desktop" && (
                      <div className={styles.preflight}>
                        <p>
                          {room.check
                            ? room.check.matches.length
                              ? "Listed matches to review: " +
                                room.check.matches.join(", ")
                              : "No listed app names matched in the candidate’s last report."
                            : "A recent desktop report is required before the interviewer can begin."}
                        </p>
                        {canConsent && (
                          <>
                            <a href="/checker/TayoChecker.exe" download>
                              Download Windows checker <Download size={13} />
                            </a>
                            <small>
                              Unsigned development build, with no published
                              checksum to compare it against yet. macOS build
                              instructions are in the repository.
                            </small>
                            <input
                              hidden
                              type="file"
                              accept=".json"
                              ref={file}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = "";
                                if (f)
                                  void handle(async () => {
                                    if (f.size > 4096)
                                      throw new Error(
                                        "Choose a checker report under 4 KB.",
                                      );
                                    await act("candidate", {
                                      type: "check",
                                      report: JSON.parse(await f.text()),
                                    });
                                  });
                              }}
                            />
                            <button
                              className={styles.secondary}
                              disabled={busy}
                              onClick={() => file.current?.click()}
                            >
                              Import fresh report
                            </button>
                          </>
                        )}
                      </div>
                    )}
                    {room.stage === "ready" && (
                      <>
                        <p>
                          {room.mode === "browser"
                            ? "Candidate consent recorded. The browser session is ready to begin."
                            : "Review the candidate-supplied report before starting. It was written on the candidate’s device and is not signed, so treat it as their own statement, not as proof."}
                        </p>
                        {canHost && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              handle(() => act("host", { type: "start" }))
                            }
                          >
                            Start interview
                          </button>
                        )}
                      </>
                    )}
                    {room.stage === "live" && (
                      <>
                        {meeting && (
                          <a href={meeting} target="_blank" rel="noreferrer">
                            Open meeting <ArrowUpRight size={14} />
                          </a>
                        )}
                        {canHost ? (
                          <>
                            <p>
                              Select a follow-up you have asked to add it to the
                              shared record.
                            </p>
                            <div className={styles.probes}>
                              {probes.map((q, i) => (
                                <button
                                  key={q}
                                  disabled={busy}
                                  onClick={() =>
                                    handle(() =>
                                      act("host", { type: "probe", index: i }),
                                    )
                                  }
                                >
                                  {q}
                                  <span>＋</span>
                                </button>
                              ))}
                            </div>
                            <button
                              disabled={busy}
                              onClick={() =>
                                handle(() => act("host", { type: "end" }))
                              }
                            >
                              Close interview
                            </button>
                          </>
                        ) : (
                          <p>
                            The interviewer can add follow-up questions. Your
                            timeline updates during the session.
                          </p>
                        )}
                      </>
                    )}
                    {room.stage === "live" &&
                      meeting &&
                      connection &&
                      canHost &&
                      observerAvailable && (
                        <button
                          className={styles.secondary}
                          disabled={busy}
                          onClick={() =>
                            handle(async () => {
                              const res = await fetch(
                                "/api/shield/" + connection.id + "/observer",
                                {
                                  method: "POST",
                                  headers: await accountHeaders(),
                                },
                              );
                              const data = await res.json();
                              if (!res.ok) throw new Error(data.error);
                              setObserverAvailable(false);
                              setMessage(
                                "Observer requested. Connection events will appear in the timeline.",
                              );
                            })
                          }
                        >
                          Invite meeting observer
                        </button>
                      )}
                    {room.stage === "closed" && (
                      <p>
                        The record is ready for both participants. Review any
                        flags with the candidate before making a hiring
                        decision.
                      </p>
                    )}
                  </>
                )}
              </section>
              <section className={styles.card}>
                <div className={styles.kicker}>
                  <FileText size={16} /> Shared record
                </div>
                <h2>Session timeline</h2>
                <ol className={styles.timeline}>
                  {room.log.map((entry, i) => (
                    <li key={i}>
                      <time>
                        {new Date(entry.at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                      <span>{entry.text}</span>
                    </li>
                  ))}
                </ol>
                <button className={styles.secondary} onClick={download}>
                  <Download size={16} /> Download record
                </button>
              </section>
            </div>
            <div className={styles.privacy}>
              <small>
                {connection
                  ? "This room is available to the named host and the holder of the private invitation. Only the host can delete it."
                  : "Rehearsal data is cleared when this page reloads."}
              </small>
              {/* The server refuses a delete made with the invite key, so the candidate is not offered one. */}
              {!canHost ? null : !confirmDelete ? (
                <button onClick={() => confirm(true)}>Delete session</button>
              ) : (
                <div>
                  <button onClick={() => confirm(false)}>Keep session</button>{" "}
                  <button
                    disabled={busy}
                    onClick={() =>
                      handle(async () => {
                        if (connection) await cloud(connection, "DELETE");
                        reset();
                        setMessage("Session deleted.");
                      })
                    }
                  >
                    Confirm deletion
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
