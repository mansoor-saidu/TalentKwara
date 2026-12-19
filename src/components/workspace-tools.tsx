"use client";

import { useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  Database,
  Download,
  FileText,
  Link2,
  LockKeyhole,
  LogIn,
  LogOut,
  PlugZap,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  Video,
} from "lucide-react";
import type { Application } from "@/lib/schemas";
import type { AppContext } from "./workspace";
import { Button, Field, Notice, PageTitle, Tag, formatDate } from "./ui";

const statuses: { value: Application["status"]; label: string }[] = [
  { value: "saved", label: "Saved" },
  { value: "preparing", label: "Preparing" },
  { value: "applied", label: "Applied" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer" },
  { value: "archived", label: "Archived" },
];

export function ApplicationTracker({ ctx }: { ctx: AppContext }) {
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const applications = ctx.workspace.applications.filter((a) =>
    filter === "all" ? a.status !== "archived" : a.status === filter,
  );
  const hasApplications = ctx.workspace.applications.length > 0;

  async function update(a: Application, status: Application["status"], notes?: string) {
    setBusy(a.jobId);
    try {
      await ctx.saveApplication(a.jobId, status, notes);
      ctx.notify("Application tracker updated.");
    } catch (e) {
      ctx.notify((e as Error).message, true);
    } finally {
      setBusy("");
    }
  }

  if (!hasApplications) return <>
    <PageTitle title="Applications & follow-ups" description="Keep your next action beside every role." />
    <section className="tracker-start">
      <Bookmark size={26} aria-hidden="true" />
      <h2>Start with a role</h2>
      <p>Find an opportunity you want to follow, then save it here.</p>
      <Button onClick={() => ctx.navigate("jobs")}>Find opportunities</Button>
      <button className="text-button" onClick={() => ctx.navigate("import")}>Have a vacancy post? Import it</button>
    </section>
  </>;

  return (
    <>
      <PageTitle
        title="Applications & follow-ups"
        description="Track your stage, keep notes, and prepare your next follow-up."
        action={
          <Button variant="secondary" onClick={() => ctx.navigate("jobs")}>
            <Search size={17} />
            Find opportunities
          </Button>
        }
      />
      <div className="tracker-filters">
        <label className="field">
          <span>Application stage</span>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All active applications</option>
            {statuses.map((s) => (
              <option value={s.value} key={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <span className="muted">
          {applications.length} {applications.length === 1 ? "role" : "roles"}
        </span>
      </div>
      {applications.length ? (
        <div className="application-list">
          {applications.map((a) => {
            const job = ctx.jobs.find((j) => j.id === a.jobId);
            if (!job) return null;
            return (
              <article className="application-row" key={a.jobId}>
                <div className="application-main">
                  <div className="application-role">
                    <h2>
                      <button onClick={() => ctx.selectJob(job)}>{job.title}</button>
                    </h2>
                    <p>
                      {job.company}
                      {job.isDemo && <Tag>Sample vacancy</Tag>}
                    </p>
                    <small>{formatDate(a.updatedAt || null)}</small>
                  </div>
                  <select
                    aria-label={`Application stage for ${job.title}`}
                    value={a.status}
                    disabled={busy === a.jobId}
                    onChange={(e) => update(a, e.target.value as Application["status"])}
                  >
                    {statuses.map((s) => (
                      <option value={s.value} key={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button
                    className="text-button"
                    aria-expanded={expanded === a.jobId}
                    onClick={() => setExpanded(expanded === a.jobId ? null : a.jobId)}
                  >
                    {expanded === a.jobId ? "Close follow-up" : "Plan follow-up"}
                  </button>
                </div>
                {expanded === a.jobId && (
                  <div className="application-expanded">
                    <ApplicationNotes
                      key={a.jobId}
                      application={a}
                      save={(notes) => update(a, a.status, notes)}
                      busy={busy === a.jobId}
                    />
                    <div className="button-row">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          ctx.openConversation("apply", job);
                        }}
                      >
                        <FileText size={16} />
                        Prepare application note
                      </Button>
                      <Button variant="ghost" onClick={() => ctx.selectJob(job)}>
                        View opportunity
                      </Button>
                      {a.status !== "archived" && (
                        <Button variant="ghost" onClick={() => update(a, "archived")}>
                          Archive
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : <p className="muted tracker-no-results">No roles at this stage. Choose another stage above.</p>}
    </>
  );
}

function ApplicationNotes({
  application,
  save,
  busy,
}: {
  application: Application;
  save: (notes: string) => void;
  busy: boolean;
}) {
  const [notes, setNotes] = useState(application.notes);
  return (
    <>
      <Field onPasteText={setNotes} label="Notes & next follow-up">
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          maxLength={5000}
          placeholder="What happens next? Add a follow-up date, the last conversation, or interview notes…"
        />
      </Field>
      <Button variant="secondary" busy={busy} onClick={() => save(notes)}>
        Save notes
      </Button>
    </>
  );
}

export function WorkspaceSettings({ ctx }: { ctx: AppContext }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const connections = [
    {
      name: "Supabase Postgres, RLS & Storage",
      detail: ctx.supabaseUser
        ? `Connected as ${ctx.supabaseUser.email || ctx.supabaseUser.phone || "signed-in member"}. Profiles, leads, applications, conversations, and CV files are protected by row-level security.`
        : "Supabase is configured. Sign in to sync your browser workspace into Postgres and private Storage buckets.",
      connected: Boolean(ctx.supabaseUser),
      icon: Database,
    },
    {
      name: "Supabase Edge Functions (tk-ai & tk-discover)",
      detail:
        ctx.settings.ai === "local"
          ? "Edge Functions are active with deterministic extraction. Add GEMINI_API_KEY or OPENAI_API_KEY to Edge Function secrets for richer AI parsing."
          : `${ctx.settings.ai === "gemini" ? "Gemini" : "OpenAI"} powers structured CV and opportunity extraction on the server.`,
      connected: true,
      icon: PlugZap,
    },
    {
      name: "Live web discovery",
      detail: "Find vacancy sources through Tavily via tk-discover, then import and review them.",
      connected: ctx.settings.search,
      icon: Search,
    },
    {
      name: "X post import & discovery",
      detail: "Read posts or search recent recruitment announcements through the official X API.",
      connected: ctx.settings.x,
      icon: Link2,
    },
    {
      name: "Recruitment images & videos",
      detail:
        "Store flyers and videos in your private vacancy-media bucket and extract spoken/on-screen details.",
      connected: ctx.settings.video,
      icon: Video,
    },
  ];

  async function remove() {
    setBusy(true);
    try {
      await ctx.resetWorkspace();
      setConfirmDelete(false);
      ctx.setTargetJob(null);
      ctx.notify("Your profile, imports, conversations, and application records were deleted.");
    } catch (e) {
      ctx.notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(ctx.workspace, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "talentkwara-workspace.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    ctx.notify("Your workspace data is ready to download.");
  }

  return (
    <>
      <PageTitle
        title="Your workspace, your control."
        description="Know what’s connected, how your information is protected by Supabase RLS, and where your data lives."
      />
      <div className="settings-layout">
        <section className="panel">
          <h2>Supabase & Edge connections</h2>
          <p className="muted">
            Provider secrets live in Supabase Edge Functions and server env, never in your browser.
          </p>
          <div className="connections-list">
            {connections.map((c) => (
              <div className="connection-row" key={c.name}>
                <span className="connection-icon">
                  <c.icon size={22} />
                </span>
                <div>
                  <h3>{c.name}</h3>
                  <p>{c.detail}</p>
                </div>
                <Tag tone={c.connected ? "green" : "neutral"}>
                  {c.connected ? "Active" : "Optional key"}
                </Tag>
              </div>
            ))}
          </div>
          <Notice>
            Hourly vacancy deadline expiry runs in Postgres via pg_cron, and live table updates stream over Supabase Realtime.
          </Notice>
        </section>

        <section className="panel data-panel">
          <span className="round-icon">
            <LockKeyhole size={24} />
          </span>
          <h2>{ctx.supabaseUser ? "Your Supabase account" : "Local preview session"}</h2>
          {ctx.supabaseUser ? (
            <>
              <p>
                Signed in as <strong>{ctx.supabaseUser.email || ctx.supabaseUser.phone}</strong>. Your profile, imported leads, applications, CV exports, and conversations are isolated to your user ID by Postgres Row-Level Security.
              </p>
              <div className="button-row">
                <Button variant="secondary" onClick={exportData}>
                  <Download size={17} />
                  Export my JSON
                </Button>
                <Button variant="ghost" onClick={() => void ctx.signOut()}>
                  <LogOut size={16} />
                  Sign out
                </Button>
              </div>
            </>
          ) : (
            <>
              <p>
                You are currently exploring in a browser-only preview. Sign in with your password to store your Career Desk in Supabase and recover it on any phone or computer.
              </p>
              <div className="button-row">
                <Button onClick={ctx.openAuthModal}>
                  <LogIn size={16} />
                  Sign in with Supabase
                </Button>
                <Button variant="secondary" onClick={exportData}>
                  <Download size={17} />
                  Export JSON
                </Button>
              </div>
            </>
          )}

          <div className="data-divider" />
          <h3>Start fresh</h3>
          <p>
            Delete your saved profile, imported opportunities, conversations, and application records. This cannot be undone.
          </p>
          {confirmDelete ? (
            <div className="delete-confirm">
              <Notice tone="warning">Download your data first if you want to keep a copy.</Notice>
              <div className="button-row">
                <Button variant="danger" busy={busy} onClick={remove}>
                  Delete my workspace
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" className="danger-text" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} />
              Delete workspace data
            </Button>
          )}
        </section>

        <section className="panel">
          <h2>Built on your real experience</h2>
          <ul className="settings-principles">
            <li>
              <ShieldCheck size={19} />
              <div>
                <strong>Your facts stay yours</strong>
                <p>Review extracted information before confirming it. Tailoring reorders supported content.</p>
              </div>
            </li>
            <li>
              <UserRound size={19} />
              <div>
                <strong>You choose what to send</strong>
                <p>Applications are prepared here and submitted by you through the original destination.</p>
              </div>
            </li>
            <li>
              <CheckCircle2 size={19} />
              <div>
                <strong>Clear sources and clear limits</strong>
                <p>Sample vacancies are labelled. Imported leads do not imply a verified employer or open position.</p>
              </div>
            </li>
          </ul>
        </section>
      </div>
    </>
  );
}
