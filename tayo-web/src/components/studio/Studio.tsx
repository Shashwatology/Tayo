"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  ChartNoAxesColumn,
  CircleUserRound,
  Compass,
  GraduationCap,
  Monitor,
  Route,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  accountSignOut,
  endSession,
  firebaseReady,
  friendlyAccountError,
  useTayoAccount,
} from "@/lib/account/client";
import { loginPath } from "@/lib/account/gate";
import {
  CloudWorkspace,
  GuestImportNotice,
} from "@/components/account/CloudWorkspace";
import {
  emptyWorkspace,
  updateApplication,
  validWorkspace,
  type Workspace,
  type Job,
  type Application,
} from "@/lib/studio/model";
import { Profile } from "./Profile";
import { Discovery } from "./Discovery";
import { Tracker } from "./Tracker";
import { Prep } from "./Prep";
import { Offers } from "./Offers";
import { AgentDesk } from "./AgentDesk";
import { ApplyContact } from "./ApplyContact";
import { contactFromAccount, type ContactProfile } from "@/lib/account/contact-profile";
import { StudioAccess } from "./ClaudeAssist";
const tabs = [
  {
    id: "agents",
    title: "Agent desk",
    icon: Compass,
    sub: "Run outreach, research, résumé design, scheduling and evidence checks.",
  },
  {
    id: "map",
    title: "Career map",
    icon: Route,
    sub: "Turn your experience into a profile you can use for every application.",
  },
  {
    id: "jobs",
    title: "Job discovery",
    icon: Compass,
    sub: "Find published openings and bring the right ones into your tracker.",
  },
  {
    id: "tracker",
    title: "Application tracker",
    icon: BriefcaseBusiness,
    sub: "Keep each opportunity, document and follow-up in one place.",
  },
  {
    id: "prep",
    title: "Interview prep",
    icon: GraduationCap,
    sub: "Build a study guide and rehearse the rounds ahead.",
  },
  {
    id: "offers",
    title: "Offer comparison",
    icon: ChartNoAxesColumn,
    sub: "Compare the cash, variable pay and equity in two offers.",
  },
  {
    id: "account",
    title: "Account & data",
    icon: SlidersHorizontal,
    sub: "Choose where your candidate workspace is stored.",
  },
] as const;
type Tab = (typeof tabs)[number]["id"];
type Theme = "system" | "light" | "dark";
const subscribeToBrowser = () => () => {};
function readDevice(key: string) {
  const data = {
    work: emptyWorkspace,
    remember: false,
    theme: "system" as Theme,
    message: "",
  };
  try {
    const pref = localStorage.getItem("tayo.studio.appearance");
    if (pref === "light" || pref === "dark") data.theme = pref;
    const raw = localStorage.getItem(key);
    if (raw) {
      const decoded: unknown = JSON.parse(raw);
      if (validWorkspace(decoded)) {
        data.work = decoded;
        data.remember = true;
      } else data.message = "The saved workspace could not be read.";
    }
  } catch {
    data.message =
      "Browser storage is unavailable. Your workspace will last for this visit.";
  }
  return data;
}
type MailNote = { on: boolean; minutes: number };
type ScreenProps = { scope: string; gated: boolean; signedInAs: string | null; suggestedName: string; suggestedContact: ContactProfile; mail: MailNote; operator: boolean };
const waitFor = (minutes: number) =>
  minutes === 60 ? "an hour" : minutes === 1 ? "a minute" : minutes + " minutes";
function WorkspaceScreen({ scope, gated, signedInAs, suggestedName, suggestedContact, mail, operator }: ScreenProps) {
  const key = "tayo.studio.v1." + scope;
  const [initial] = useState(() => readDevice(key));
  const [work, setWork] = useState<Workspace>(initial.work);
  const [contact, setContact] = useState(suggestedContact);
  const [profileRevision, setProfileRevision] = useState(0);
  const [tab, setTab] = useState<Tab>(() => {
    const requested = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null;
    return tabs.find(item => item.id === requested)?.id || "map";
  });
  const [selected, setSelected] = useState("");
  const [theme, setTheme] = useState<Theme>(initial.theme);
  const [remember, setRemember] = useState(initial.remember);
  const [message, setMessage] = useState(initial.message);
  const [discard, setDiscard] = useState(false);
  const [leaving, setLeaving] = useState(false);
  async function signOutHere() {
    setLeaving(true);
    try {
      await accountSignOut();
    } catch (error) {
      setMessage(friendlyAccountError(error));
      setLeaving(false);
    }
  }
  useEffect(() => {
    if (!remember) return;
    try {
      localStorage.setItem(key, JSON.stringify(work));
    } catch {
      queueMicrotask(() =>
        setMessage(
          "This browser could not save the workspace. Export a cloud copy from Account & data.",
        ),
      );
    }
  }, [work, remember, key]);
  function changeRemember(next: boolean) {
    if (!next) {
      try {
        localStorage.removeItem(key);
      } catch {
        setMessage("This browser could not clear its saved copy.");
        return false;
      }
    }
    setRemember(next);
    return true;
  }
  // On a phone the tabs are one sideways strip: keep the open one in view.
  useEffect(() => {
    document
      .querySelector('.stu-rail nav [aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [tab]);
  const current = tabs.find((t) => t.id === tab)!;
  function change(part: Partial<Workspace>) {
    setWork((w) => ({ ...w, ...part }));
  }
  function navigate(id: Tab) {
    setTab(id);
    setMessage("");
    window.scrollTo({ top: 0 });
  }
  function prepare(id: string) {
    setSelected(id);
    navigate("prep");
  }
  function clear() {
    if (!changeRemember(false)) return;
    setWork(emptyWorkspace);
    setSelected("");
    setDiscard(false);
    setMessage("Local workspace cleared.");
  }
  function save(job: Job) {
    const existing = work.applications.find(
      (a) => a.id === job.id || (job.url && a.url === job.url),
    );
    if (existing) {
      setSelected(existing.id);
      navigate("tracker");
      setMessage("This role is already in your tracker.");
      return;
    }
    if (work.applications.length >= 200) {
      setMessage("This workspace holds up to 200 roles.");
      return;
    }
    const app: Application = {
      ...job,
      stage: "Saved",
      savedAt: new Date().toISOString(),
      cvVersion: "",
      followUp: "",
    };
    setWork((w) => ({ ...w, applications: [app, ...w.applications] }));
    setSelected(app.id);
    navigate("tracker");
    setMessage("Role saved. Your application packet is ready.");
  }
  function update(id: string, fields: Partial<Application>) {
    setWork((w) => ({
      ...w,
      applications: w.applications.map((a) =>
        a.id === id ? updateApplication(a, fields) : a,
      ),
    }));
  }
  return (
    <div className="stu" data-theme={theme}>
      <header className="stu-top">
        <Link href="/" className="stu-logo">
          Tayo<span>.</span>
        </Link>
        <span className="stu-divider">/</span>
        <span className="stu-product">Candidate studio</span>
        <div className="stu-top-right">
          <label className="stu-theme">
            <Monitor size={15} />
            <select
              aria-label="Appearance"
              value={theme}
              onChange={(e) => {
                const next = e.target.value as Theme;
                setTheme(next);
                try {
                  localStorage.setItem("tayo.studio.appearance", next);
                } catch {}
              }}
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <button
            className="stu-user"
            aria-label="Account and data"
            onClick={() => navigate("account")}
          >
            <CircleUserRound size={20} />
          </button>
        </div>
      </header>
      <div className="stu-shell">
        {/* Not an aside: the nav inside is the landmark, and the page has one aside beside the work. */}
        <div className="stu-rail">
          <span className="stu-rail-title">Workspace</span>
          <nav aria-label="Candidate workspace">
            {tabs.map((t) => (
              <button
                key={t.id}
                aria-current={tab === t.id ? "page" : undefined}
                onClick={() => navigate(t.id)}
              >
                <t.icon size={17} />
                <span>{t.title}</span>
              </button>
            ))}
          </nav>
          <div className="stu-rail-end">
            <ShieldCheck size={17} />
            <span>
              {remember ? "Saved on this device" : "Session workspace"}
            </span>
          </div>
        </div>
        <main className="stu-main">
          {!gated && (
            <p className="stu-setup" role="note">
              Sign-in is {firebaseReady ? "only partly" : "not"} set up on this
              deployment, so the studio opens without asking for an account.
            </p>
          )}
          <GuestImportNotice
            key={scope}
            uid={scope}
            onImport={(data: unknown) => {
              if (!validWorkspace(data))
                throw new Error("This workspace could not be imported.");
              setWork(data);
              setSelected("");
              setTab("map");
              setProfileRevision((r) => r + 1);
              setMessage(
                "Guest workspace imported. You can now save a cloud copy in Account & data.",
              );
            }}
          />
          <header className="stu-heading">
            <h1>{current.title}</h1>
            <p>{current.sub}</p>
          </header>
          {message && (
            <div className="stu-status" role="status">
              <span>{message}</span>
              <button
                aria-label="Dismiss notification"
                onClick={() => setMessage("")}
              >
                ×
              </button>
            </div>
          )}
          {
            <>
              {tab === "map" && (
                <Profile
                  key={profileRevision}
                  work={work}
                  suggestedName={suggestedName}
                  change={change}
                  discover={() => navigate("jobs")}
                  notify={setMessage}
                />
              )}
              {tab === "agents" && (
                <AgentDesk work={work} open={navigate} prepare={prepare} />
              )}
              {tab === "jobs" && (
                <Discovery work={work} save={save} notify={setMessage} />
              )}
              {tab === "tracker" && (
                <Tracker
                  work={work}
                  selected={selected}
                  setSelected={setSelected}
                  update={update}
                  discover={() => navigate("jobs")}
                  prepare={prepare}
                  notify={setMessage}
                />
              )}
              {tab === "prep" && (
                <Prep
                  work={work}
                  selected={selected}
                  setSelected={setSelected}
                  notify={setMessage}
                />
              )}
              {tab === "offers" && <Offers candidate={work.name} />}
              {tab === "account" && (
                <>
                  {operator && <a className="stu-outline" href="/operations">Open operator diagnostics</a>}
                  {signedInAs !== null && (
                    <section className="stu-panel">
                      <h2>Account</h2>
                      <p>
                        Signed in{signedInAs && " as " + signedInAs}.{" "}
                        {remember
                          ? "The copy remembered on this device stays here when you sign out."
                          : "This workspace is not remembered on this device, so signing out clears it."}
                      </p>
                      <div className="stu-actions">
                        <button
                          className="stu-outline"
                          disabled={leaving}
                          onClick={signOutHere}
                        >
                          Sign out
                        </button>
                      </div>
                    </section>
                  )}
                  {gated && (
                    <section className="stu-panel">
                      <h2>Email from Tayo</h2>
                      {mail.on ? (
                        <p>
                          Tayo writes only to{" "}
                          {signedInAs || "the address of your Google account"}: a
                          welcome note after your first sign-in, one reminder if
                          your studio has no résumé {waitFor(mail.minutes)}{" "}
                          later, and your company sheet when you build the career
                          map or ask for it again. Your résumé text is never
                          part of a letter.
                        </p>
                      ) : (
                        <p>
                          Mail is not set up on this site, so Tayo sends no
                          email.
                        </p>
                      )}
                    </section>
                  )}
                  <section className="stu-panel">
                    <h2>Device storage</h2>
                    <p>
                      Your résumé is read in this browser. Keep a copy here only
                      on a device you trust.
                    </p>
                    <label className="stu-check">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => changeRemember(e.target.checked)}
                      />{" "}
                      Remember this workspace on this device
                    </label>
                    <div className="stu-actions">
                      {discard ? (
                        <>
                          <button className="stu-btn" onClick={clear}>
                            Confirm clear workspace
                          </button>
                          <button
                            className="stu-outline"
                            onClick={() => setDiscard(false)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          className="stu-outline"
                          onClick={() => setDiscard(true)}
                        >
                          Clear local workspace
                        </button>
                      )}
                    </div>
                  </section>
                  <section className="stu-panel">
                    <CloudWorkspace
                      value={work}
                      onRestore={(value: unknown) => {
                        if (validWorkspace(value)) {
                          setWork(value);
                          setSelected("");
                          setMessage("Cloud workspace restored.");
                        } else
                          throw new Error(
                            "This snapshot is incompatible with the current workspace.",
                          );
                      }}
                      onClearLocal={clear}
                    />
                  </section>
                </>
              )}
              {(tab === "map" || tab === "jobs" || tab === "account") && (
                <details className="stu-panel">
                  <summary>Assisted apply extension</summary>
                  <p>
                    Download the extension, unzip it, open Chrome’s Extensions
                    page, enable Developer mode and choose Load unpacked. Copy
                    your reviewed details below and paste them into Import from Tayo
                    in the extension. Open a supported hiring form and choose Fill this form.
                  </p>
                  <ApplyContact contact={contact} setContact={setContact} signedIn={scope !== "guest"} />
                  <a
                    className="stu-outline"
                    href="/assisted-apply/tayo-assisted-apply.zip"
                    download
                  >
                    Download extension <ArrowUpRight size={15} />
                  </a>
                </details>
              )}
            </>
          }
        </main>
      </div>
    </div>
  );
}
/** `account` is the uid behind the verified server session, or null where this deployment does not require sign-in. */
export default function Studio({
  account,
  mail,
  operator = false,
  claudeProblem = "",
}: {
  account: string | null;
  mail: MailNote;
  operator?: boolean;
  claudeProblem?: string;
}) {
  const { user, loading } = useTayoAccount();
  const browser = useSyncExternalStore(
    subscribeToBrowser,
    () => true,
    () => false,
  );
  const gated = account !== null;
  const signedOut = gated && browser && !loading && user?.uid !== account;
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!signedOut) return;
    let current = true;
    // The server session ends first, so the sign-in page does not send this browser straight back.
    endSession().then(
      () => {
        if (current)
          window.location.replace(
            loginPath(window.location.pathname + window.location.search),
          );
      },
      () => {
        if (current) setStuck(true);
      },
    );
    return () => {
      current = false;
    };
  }, [signedOut]);
  if (loading || !browser || signedOut)
    return (
      <main className="stu stu-wait" role="status">
        {stuck
          ? "Tayo could not close your session. Check your connection and reload this page."
          : signedOut
            ? "Taking you to sign in…"
            : "Opening candidate studio…"}
      </main>
    );
  const scope = user?.uid ?? "guest";
  return (
    <StudioAccess.Provider value={{ gated, claudeProblem }}>
      <WorkspaceScreen
        key={scope}
        scope={scope}
        gated={gated}
        signedInAs={user ? user.email || user.displayName || "" : null}
        suggestedName={user?.displayName?.trim().slice(0, 100) || ""}
        suggestedContact={contactFromAccount(user)}
        mail={mail}
        operator={operator}
      />
    </StudioAccess.Provider>
  );
}
