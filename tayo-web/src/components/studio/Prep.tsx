"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Download, Mic, Printer, Square } from "lucide-react";
import { download, printGuide } from "@/lib/studio/files";
import { BriefingVideo } from "./BriefingVideo";
import {
  employerBrief,
  match,
  prepGuide,
  trackFor,
  type Workspace,
} from "@/lib/studio/model";

function Practice({ questions }: { questions: readonly string[] }) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [review, setReview] = useState(false);
  const [recording, setRecording] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function record() {
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw new Error(
          "Voice recording is unavailable in this browser. Use the written rehearsal below.",
        );
      const audio = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        audio.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = audio;
      const rec = new MediaRecorder(audio);
      recorder.current = rec;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => {
        if (timer.current) clearTimeout(timer.current);
        audio.getTracks().forEach((t) => t.stop());
        if (mounted.current) {
          setRecording(false);
          setUrl(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })));
        }
      };
      rec.start();
      setRecording(true);
      timer.current = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 120000);
    } catch (e) {
      stream.current?.getTracks().forEach((t) => t.stop());
      setError(e instanceof Error ? e.message : "Microphone unavailable.");
    }
  }
  return (
    <section className="stu-panel">
      <div className="stu-panel-title">
        <h2>Practice room</h2>
        <span className="stu-meta">
          {index + 1} / {questions.length}
        </span>
      </div>
      <blockquote className="stu-question">{questions[index]}</blockquote>
      <label>
        Rehearse your answer
        <textarea
          rows={4}
          maxLength={5000}
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value);
            setReview(false);
          }}
        />
      </label>
      <div className="stu-actions">
        <button
          className="stu-outline"
          onClick={() => setReview(true)}
          disabled={!answer.trim()}
        >
          Review answer
        </button>
        <button
          className="stu-outline"
          onClick={() => (recording ? recorder.current?.stop() : void record())}
        >
          {recording ? <Square size={14} /> : <Mic size={14} />}{" "}
          {recording ? "Stop recording" : "Record rehearsal"}
        </button>
        <button
          className="stu-text"
          disabled={recording}
          onClick={() => {
            setIndex((index + 1) % questions.length);
            setAnswer("");
            setReview(false);
            setUrl("");
          }}
        >
          Next question <ArrowRight size={14} />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {url && <audio aria-label="Your rehearsal" controls src={url} />}
      {review && (
        <div className="stu-note">
          <b>Self-review</b>
          <p>
            {answer.trim().split(/\s+/).length} words. Identify your decision,
            an alternative you considered and one observable outcome. Revise the
            weakest part, then rehearse again.
          </p>
        </div>
      )}
      <small>Recordings stay in this tab and stop after two minutes.</small>
    </section>
  );
}
export function Prep({
  work,
  selected,
  setSelected,
  notify,
}: {
  work: Workspace;
  selected: string;
  setSelected: (id: string) => void;
  notify: (s: string) => void;
}) {
  const [role, setRole] = useState(work.target || "");
  const [company, setCompany] = useState("");
  const [note, setNote] = useState("");
  const [notesByRole, setNotesByRole] = useState<
    Record<string, { interviewer: string; source: string; notes: string }>
  >({});
  const saved = work.applications.find((a) => a.id === selected);
  const job = saved ?? {
    id: "practice",
    role: role.trim() || "Target role",
    company: company.trim() || "Independent practice",
    location: "",
    url: "",
    description: note,
  };
  const track = trackFor(job.role);
  const dossier = employerBrief(job.company);
  const key = saved?.id ?? "practice-" + job.company;
  const research = notesByRole[key] ?? {
    interviewer: "",
    source: "",
    notes: "",
  };
  const guide = prepGuide(work, job, research);
  const gaps = match(work.source, job.description + " " + job.role).gaps;
  return (
    <>
      <section className="stu-panel">
        <div className="stu-panel-title">
          <h2>Interview brief</h2>
          <span className="stu-meta">Before the interview</span>
        </div>
        <label>
          Prepare for
          <select
            value={saved?.id ?? ""}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Custom practice</option>
            {work.applications.map((a) => (
              <option value={a.id} key={a.id}>
                {a.role} · {a.company}
              </option>
            ))}
          </select>
        </label>
        {!saved && (
          <>
            <div className="stu-pair">
              <label>
                Practice role
                <input
                  value={role}
                  placeholder="Software engineer"
                  onChange={(e) => setRole(e.target.value)}
                />
              </label>
              <label>
                Company
                <input
                  value={company}
                  placeholder="Target employer"
                  onChange={(e) => setCompany(e.target.value)}
                />
              </label>
            </div>
            <label>
              Job description
              <textarea
                value={note}
                maxLength={10000}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
              />
            </label>
          </>
        )}
        <div className="stu-note">
          <span className="stu-meta">Round to practise</span>
          <h3>{track.round}</h3>
          <p>{track.exercise}</p>
          <a href={track.resource} rel="noreferrer" target="_blank">
            Open study resource ↗
          </a>
        </div>
        <details>
          <summary>Company &amp; interviewer research</summary>
          {dossier && (
            <div className="stu-note">
              <h3>{job.company}</h3>
              <p>{dossier.overview}</p>
              <p>{dossier.prompt}</p>
              <a href={dossier.source} target="_blank" rel="noreferrer">
                Read the employer source ↗
              </a>
            </div>
          )}
          <p>
            Add a relevant detail from a public company bio, a talk or a
            publication to this guide.
          </p>
          <label>
            Interviewer name or role
            <input
              value={research.interviewer}
              maxLength={150}
              onChange={(e) =>
                setNotesByRole((prev) => ({
                  ...prev,
                  [key]: { ...research, interviewer: e.target.value },
                }))
              }
            />
          </label>
          <label>
            Public professional source
            <input
              type="url"
              placeholder="https://"
              maxLength={1800}
              value={research.source}
              onChange={(e) =>
                setNotesByRole((prev) => ({
                  ...prev,
                  [key]: { ...research, source: e.target.value },
                }))
              }
            />
          </label>
          <label>
            Research notes
            <textarea
              value={research.notes}
              maxLength={1600}
              rows={3}
              onChange={(e) =>
                setNotesByRole((prev) => ({
                  ...prev,
                  [key]: { ...research, notes: e.target.value },
                }))
              }
            />
          </label>
          <small>
            Notes are included in the guide you download or print during this
            visit.
          </small>
        </details>
        {gaps.length > 0 && (
          <p>
            <b>Learning priorities</b> · {gaps.join(", ")}
          </p>
        )}
        <div className="stu-actions">
          <button
            className="stu-btn"
            onClick={() => download("Tayo-interview-guide.txt", guide)}
          >
            <Download size={15} /> Download guide
          </button>
          <button
            className="stu-outline"
            onClick={() => {
              try {
                printGuide(guide);
              } catch (e) {
                notify(
                  e instanceof Error ? e.message : "Print window unavailable.",
                );
              }
            }}
          >
            <Printer size={15} /> Print / save PDF
          </button>
        </div>
        <details>
          <summary>Preview full guide</summary>
          <pre>{guide}</pre>
        </details>
      </section>
      <BriefingVideo
        key={job.id + "-" + job.role + "-" + job.company}
        role={job.role}
        company={job.company}
        round={track.round}
        questions={track.prompts}
      />
      <Practice key={job.id + track.name} questions={track.prompts} />
    </>
  );
}
