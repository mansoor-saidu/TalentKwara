"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { Leaf } from "lucide-react";
import { ConversationalDesk, type ConversationAdapter } from "./conversation-desk";
import { learningShortcuts, type LearningResponse } from "@/lib/learning";
import {
  emptyProfile,
  type Application,
  type ConversationFlow,
  type ConversationRecord,
  type Job,
  type Lead,
  type Opportunity,
  type Profile,
} from "@/lib/schemas";
import { createClient } from "@/lib/supabase/client";
import {
  fetchSupabaseWorkspace,
  findLearningWithSupabase,
  importOpportunityWithSupabase,
  parseProfileWithSupabase,
  publishLeadInSupabase,
  readLocalDraft,
  saveApplicationToSupabase,
  saveProfileToSupabase,
  upsertConversationInSupabase,
  writeLocalDraft,
} from "@/lib/supabase/workspace-client";

const FLOW_PREVIEWS: {
  id: ConversationFlow;
  tab: string;
  heading: string;
  summary: string;
  deskAsk: string;
  candidateReply: string;
  artifact: string;
}[] = [
  {
    id: "profile",
    tab: "Profile intake",
    heading: "Informal work counts when stated plainly",
    summary: "Upload a PDF or answer six short questions on skills, SIWES, NYSC, or shop work.",
    deskAsk: "Tell me one real task where you used Microsoft Excel.",
    candidateReply: "Recorded daily stock at our family store in Tanke.",
    artifact: "Saved to confirmed profile with zero invented metrics.",
  },
  {
    id: "import",
    tab: "Vacancy check",
    heading: "Turn a forwarded post into checked facts",
    summary: "Paste a WhatsApp post, web link, or flyer and verify every destination.",
    deskAsk: "Does careers@example.com match the email on the flyer?",
    candidateReply: "Yes, confirmed against the posted announcement.",
    artifact: "Added to your opportunities with verbatim source quote.",
  },
  {
    id: "tailor",
    tab: "CV tailoring",
    heading: "Reorder your strongest proof honestly",
    summary: "Confirmed relevant skills move up on your A4 PDF while gaps stay visible.",
    deskAsk: "This role asks for Figma. Have you used it in real work?",
    candidateReply: "Not yet, keep my CV strictly to Canva.",
    artifact: "Generated A4 PDF archived in private Supabase Storage.",
  },
  {
    id: "apply",
    tab: "Application note",
    heading: "Draft your cover note and checklist",
    summary: "Prepare a clear message from your overlapping skills and send it yourself.",
    deskAsk: "Add one sentence on why this Ilorin schedule works for you.",
    candidateReply: "I live near Challenge and can start morning shifts immediately.",
    artifact: "Tracked under My applications as preparing.",
  },
  {
    id: "learn",
    tab: "Skill coaching",
    heading: "Pair each gap with a practical proof task",
    summary: "Get verified tutorial searches alongside a one-week task you can build.",
    deskAsk: "How much practice time can you spare for Figma this week?",
    candidateReply: "Thirty minutes each evening.",
    artifact: "Assigned a two-screen mobile layout exercise.",
  },
];

async function localJsonApi<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers:
      init?.body instanceof FormData
        ? init.headers
        : { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "Request failed.");
  return body;
}

export function HomePage({ initialJobs }: { initialJobs: Job[] }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [targetJob, setTargetJob] = useState<Job | null>(initialJobs[0] || null);
  const [previewFlow, setPreviewFlow] = useState<ConversationFlow>("profile");
  const [deskFlow, setDeskFlow] = useState<ConversationFlow>("profile");

  useEffect(() => {
    const local = readLocalDraft();
    if (local?.profile?.name) {
      setProfile(local.profile);
    }
    if (!supabase) return;
    let mounted = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!mounted || !data.user) return;
      setUser(data.user);
      const ws = await fetchSupabaseWorkspace(supabase, data.user.id).catch(() => null);
      if (mounted && ws) {
        setProfile(ws.workspace.profile);
        setJobs([...ws.workspace.jobs, ...ws.sampleJobs]);
        setLeads(ws.workspace.leads);
        setApplications(ws.workspace.applications);
      }
    });
    return () => {
      mounted = false;
    };
  }, [supabase]);

  const adapter: ConversationAdapter = {
    mode: "home",
    isAuthenticated: Boolean(user),
    userEmail: user?.email || null,
    profile,
    jobs,
    leads,
    applications,
    targetJob,
    onSelectTargetJob: setTargetJob,
    onSaveProfile: async (next) => {
      setProfile(next);
      if (supabase && user) {
        await saveProfileToSupabase(supabase, next);
      } else {
        const existing = readLocalDraft();
        writeLocalDraft({
          profile: next,
          conversations: existing?.conversations || [],
          updatedAt: new Date().toISOString(),
        });
        await localJsonApi("/api/workspace", {
          method: "PATCH",
          body: JSON.stringify({ action: "profile", profile: next }),
        }).catch(() => null);
      }
    },
    onParseProfile: async (input) => {
      if (supabase && user) {
        return parseProfileWithSupabase(supabase, user.id, input);
      }
      if (input.file) {
        const form = new FormData();
        form.append("file", input.file);
        return localJsonApi("/api/profile/parse", { method: "POST", body: form });
      }
      return localJsonApi("/api/profile/parse", {
        method: "POST",
        body: JSON.stringify({ text: input.text || "" }),
      });
    },
    onImportOpportunity: async (input) => {
      if (supabase && user) {
        const res = await importOpportunityWithSupabase(supabase, user.id, input);
        setLeads((prev) => [...res.leads, ...prev]);
        return res;
      }
      if (input.file) {
        const form = new FormData();
        form.append("file", input.file);
        const res = await localJsonApi<{ leads: Lead[]; warnings: string[]; mode: string }>(
          "/api/opportunities",
          { method: "POST", body: form },
        );
        setLeads((prev) => [...res.leads, ...prev]);
        return res;
      }
      const res = await localJsonApi<{ leads: Lead[]; warnings: string[]; mode: string }>(
        "/api/opportunities",
        {
          method: "POST",
          body: JSON.stringify(input.url ? { url: input.url } : { text: input.text || "" }),
        },
      );
      setLeads((prev) => [...res.leads, ...prev]);
      return res;
    },
    onPublishLead: async (leadId, opportunity) => {
      if (supabase && user) {
        const published = await publishLeadInSupabase(supabase, leadId, opportunity);
        setJobs((prev) => [published, ...prev.filter((j) => j.id !== published.id)]);
        return published;
      }
      const res = await localJsonApi<{ job: Job }>("/api/opportunities", {
        method: "PATCH",
        body: JSON.stringify({ id: leadId, opportunity }),
      });
      setJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
      return res.job;
    },
    onSaveApplication: async (jobId, status, notes) => {
      if (supabase && user) {
        await saveApplicationToSupabase(supabase, user.id, { jobId, status, notes });
      } else {
        await localJsonApi("/api/workspace", {
          method: "PATCH",
          body: JSON.stringify({ action: "application", application: { jobId, status, notes } }),
        });
      }
      setApplications((prev) => [
        ...prev.filter((a) => a.jobId !== jobId),
        { jobId, status, notes, updatedAt: new Date().toISOString() },
      ]);
    },
    onFindLearning: async (jobId, skill) => {
      if (supabase && user) {
        return findLearningWithSupabase(supabase, jobId, skill);
      }
      return localJsonApi<LearningResponse>("/api/learning", {
        method: "POST",
        body: JSON.stringify({ jobId, skill }),
      }).catch((): LearningResponse => ({
        skill,
        resources: [],
        shortcuts: learningShortcuts(skill),
        mode: "shortcuts",
        notices: [],
        searchedAt: null,
      }));
    },
    onPersistConversation: async (rec: Omit<ConversationRecord, "id" | "updatedAt">) => {
      if (supabase && user) {
        await upsertConversationInSupabase(supabase, user.id, rec);
        return;
      }
      const existing = readLocalDraft();
      const record: ConversationRecord = {
        ...rec,
        id: rec.flow,
        updatedAt: new Date().toISOString(),
      };
      writeLocalDraft({
        profile: existing?.profile || profile,
        conversations: [
          record,
          ...(existing?.conversations || []).filter((c) => c.flow !== rec.flow),
        ],
        updatedAt: new Date().toISOString(),
      });
    },
    onOpenWorkspace: (flow, jobId) => {
      const qs = new URLSearchParams();
      if (flow) qs.set("flow", flow);
      if (jobId) qs.set("job", jobId);
      router.push(`/app${qs.toString() ? `?${qs.toString()}` : ""}`);
    },
    onRequestSignIn: () => router.push("/login"),
  };

  const activePreview =
    FLOW_PREVIEWS.find((item) => item.id === previewFlow) || FLOW_PREVIEWS[0];
  const boardRows = initialJobs
    .filter((j) => j.eligibleCountries.includes("Nigeria") && j.id !== "sample-va")
    .slice(0, 4);

  return (
    <div>
      <a href="#main-desk" className="tk-skip">
        Skip to Career Desk
      </a>

      <header className="tk-nav-slab">
        <div className="container tk-nav-inner">
          <Link href="/" className="tk-wordmark" aria-label="TalentKwara home">
            <span className="tk-wordmark-mark" aria-hidden="true">
              <Leaf size={18} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span>TalentKwara</span>
          </Link>

          <nav className="tk-nav-links" aria-label="Primary">
            <a href="#flows" className="tk-nav-link tk-nav-hide-mobile">
              Guided flows
            </a>
            <a href="#board" className="tk-nav-link tk-nav-hide-mobile">
              Vacancy board
            </a>
            <Link
              href={user ? "/app#settings" : "/login"}
              className="tk-nav-link tk-nav-hide-mobile"
            >
              {user ? "Account synced" : "Sign in"}
            </Link>
            <Link href="/app" className="tk-nav-cta">
              Career Desk
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-desk">
        {/* Section 1: Hero (Counter posture with live conversational intake) */}
        <section className="tk-hero">
          <div className="container tk-hero-grid">
            <div className="tk-hero-copy">
              <h1>Honest CVs from real work.</h1>
              <p className="lead">
                Turn shop work, SIWES, or formal roles into Kwara job matches.
              </p>
              <div className="tk-hero-actions">
                <button
                  type="button"
                  className="tk-btn-primary"
                  onClick={() => {
                    setDeskFlow("profile");
                    const el = document.querySelector<HTMLElement>(
                      "#desk-intake button, #desk-intake input",
                    );
                    el?.focus();
                  }}
                >
                  Start guided profile
                </button>
                <Link href="/app" className="tk-btn-outline">
                  Open workspace
                </Link>
              </div>
            </div>

            <div id="desk-intake" className="tk-hero-stage">
              <ConversationalDesk
                adapter={adapter}
                initialFlow={deskFlow}
                compact={true}
                showFlowTabs={true}
              />
            </div>
          </div>
        </section>

        {/* Section 2: Switcher (Five conversational flows) */}
        <section id="flows" className="tk-section">
          <div className="container">
            <div className="tk-head-split">
              <h2>One question at a time.</h2>
              <p className="lead">
                Pick any task to preview the exact questions TalentKwara asks.
              </p>
            </div>

            <div
              className="tk-switcher-tabs"
              role="tablist"
              aria-label="Conversational workflow previews"
            >
              {FLOW_PREVIEWS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={previewFlow === item.id}
                  className="tk-switcher-tab"
                  onClick={() => setPreviewFlow(item.id)}
                >
                  {item.tab}
                </button>
              ))}
            </div>

            <div className="tk-switcher-panel" role="tabpanel">
              <div className="tk-switcher-copy">
                <div>
                  <h3>{activePreview.heading}</h3>
                  <p>{activePreview.summary}</p>
                </div>
                <Link href={`/app?flow=${activePreview.id}`} className="tk-btn-outline">
                  Run {activePreview.tab.toLowerCase()}
                </Link>
              </div>

              <div className="tk-dialogue-sample">
                <div className="tk-sample-turn">
                  <span className="tk-sample-who">Career Desk</span>
                  <p className="tk-sample-text">{activePreview.deskAsk}</p>
                </div>
                <div className="tk-sample-turn">
                  <span className="tk-sample-who">Candidate</span>
                  <p className="tk-sample-text">{activePreview.candidateReply}</p>
                </div>
                <p className="tk-sample-result">{activePreview.artifact}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Kwara Noticeboard Table (live rows from Supabase) */}
        <section id="board" className="tk-section-generous">
          <div className="container">
            <div className="tk-head-split">
              <h2>On the Kwara noticeboard.</h2>
              <p className="lead">
                Live Supabase rows, marked sample until you import.
              </p>
            </div>

            <div className="tk-board-wrap">
              <table className="tk-table">
                <caption className="visually-hidden">
                  Illustrative Kwara and Nigeria remote vacancies
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Role</th>
                    <th scope="col">Place</th>
                    <th scope="col">Skills</th>
                    <th scope="col">Pay</th>
                    <th scope="col">Fit</th>
                  </tr>
                </thead>
                <tbody>
                  {boardRows.map((job) => (
                    <tr key={job.id}>
                      <td>
                        <span className="tk-role-name">{job.title}</span>
                        <span className="tk-role-sub">
                          {job.company} ({job.isDemo ? "sample" : "imported"})
                        </span>
                      </td>
                      <td>
                        <span>{job.location}</span>
                      </td>
                      <td>
                        <span>{job.requiredSkills.slice(0, 2).join(", ")}</span>
                      </td>
                      <td className="num">
                        <span className="tk-badge">{job.salary}</span>
                      </td>
                      <td>
                        <Link
                          href={`/app?flow=tailor&job=${encodeURIComponent(job.id)}`}
                          className="tk-table-link"
                        >
                          Check fit
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Section 4: Statement Band */}
        <section className="tk-statement-band">
          <div className="container">
            <div className="tk-statement-body">
              <p className="tk-statement-quote">
                We reorder what you have actually done and name what is missing, because an honest CV survives the interview.
              </p>
              <p className="lead">
                Confirmed facts stay distinct from AI suggestions, and you decide when to send.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5: Rows (Supabase & Evidence Architecture) */}
        <section className="tk-section-generous">
          <div className="container">
            <div className="tk-head-stack">
              <h2>Built to protect your record.</h2>
            </div>

            <div className="tk-rows">
              <div className="tk-row">
                <h3>Row-level security</h3>
                <p>
                  Your profile, imported leads, and CV snapshots belong solely to your signed-in Supabase account.
                </p>
              </div>
              <div className="tk-row">
                <h3>Source quotes kept</h3>
                <p>
                  Every imported WhatsApp post, web listing, or flyer retains its verbatim evidence for review.
                </p>
              </div>
              <div className="tk-row">
                <h3>Private file buckets</h3>
                <p>
                  Uploaded CVs, flyers, and generated A4 PDFs stay isolated inside user-scoped Supabase Storage folders.
                </p>
              </div>
              <div className="tk-row">
                <h3>Hourly expiry checks</h3>
                <p>
                  Scheduled Postgres jobs close passed deadlines automatically so expired vacancies step aside.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 6: Closing Action Band */}
        <section className="tk-close-band">
          <div className="container tk-close-inner">
            <h2>Bring what you have done.</h2>
            <div className="tk-close-actions">
              <Link href="/app?flow=profile" className="tk-btn-on-dark">
                Start in conversation
              </Link>
              <Link href="/login" className="tk-btn-ghost-dark">
                Sign in with email
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer: Letter Close */}
      <footer className="tk-footer">
        <div className="container tk-footer-letter">
          <div className="tk-signoff">
            <p className="tk-signoff-line">From the Career Desk in Ilorin, Kwara State.</p>
            <p className="tk-colophon">
              Sample roles and sample candidates are labelled for demonstration. TalentKwara never charges application fees or submits applications on your behalf.
            </p>
          </div>

          <nav className="tk-footer-nav" aria-label="Footer">
            <Link href="/app" className="tk-nav-link">
              Workspace
            </Link>
            <Link href="/app?flow=import" className="tk-nav-link">
              Import vacancy
            </Link>
            <Link href="/app?flow=tailor" className="tk-nav-link">
              CV studio
            </Link>
            <Link href="/login" className="tk-nav-link">
              Sign in
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
