"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import {
  Bookmark,
  BookOpen,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CircleHelp,
  FileText,
  Globe2,
  LayoutDashboard,
  Leaf,
  Link2,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import type { CareerTarget } from "@/lib/career-target";
import type { LearningResponse } from "@/lib/learning";
import type { SharedJobDraft } from "@/lib/shared-job";
import type {
  Application,
  ConversationFlow,
  ConversationRecord,
  Job,
  Lead,
  Opportunity,
  Profile,
  Settings,
  Workspace,
} from "@/lib/schemas";
import { emptyProfile, readiness } from "@/lib/schemas";
import { rankJobs, type Match } from "@/lib/matching";
import { sampleProfile } from "@/lib/demo";
import { createClient } from "@/lib/supabase/client";
import {
  deleteLeadFromSupabase,
  fetchSupabaseWorkspace,
  findLearningWithSupabase,
  importOpportunityWithSupabase,
  improveCvWithSupabase,
  parseProfileWithSupabase,
  publishLeadInSupabase,
  removeApplicationFromSupabase,
  resetWorkspaceInSupabase,
  saveApplicationToSupabase,
  ensurePrivateFeedJob,
  saveProfileToSupabase,
  searchJobsWithSupabase,
  searchXWithSupabase,
  subscribeToWorkspaceChanges,
  syncLocalDraftIntoSupabase,
  upsertConversationInSupabase,
} from "@/lib/supabase/workspace-client";
import { AuthCard } from "./auth-card";
import { ConversationalDesk, type ConversationAdapter } from "./conversation-desk";
import { Button, Empty, PageTitle, Tag, Toast } from "./ui";
import { ProfileEditor } from "./profile-editor";
import { JobBoard, JobDetail } from "./jobs";
import { CVStudio } from "./cv-studio";
import { OpportunityImport } from "./opportunity-import";
import { ApplicationTracker, WorkspaceSettings } from "./workspace-tools";
import { ImpactDashboard } from "./impact-dashboard";
import { AgentWorkflow } from "./agents/agent-workflow";
import { useOffline } from "@/lib/offline/hooks";
import { addPending, clearPending, getPending, removePending } from "@/lib/offline/queue";

export type Tab =
  | "overview"
  | "guide"
  | "learn"
  | "jobs"
  | "profile"
  | "cv"
  | "applications"
  | "import"
  | "settings";

const navigation: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "guide", label: "My CV", icon: FileText },
  { id: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { id: "applications", label: "Follow-ups", icon: Bookmark },
  { id: "learn", label: "Learn skills", icon: BookOpen },
];
const supportingNavigation: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Progress & career tools", icon: LayoutDashboard },
  { id: "profile", label: "Profile details", icon: UserRound },
  { id: "cv", label: "CV editor & exports", icon: FileText },
  { id: "import", label: "Add a job link or post", icon: Link2 },
];
const allNavigation = [...navigation, ...supportingNavigation];

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers:
      init?.body instanceof FormData
        ? init.headers
        : { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "The request failed. Please try again.");
  return body;
}

export type AppContext = {
  workspace: Workspace;
  jobs: Job[];
  settings: Settings;
  supabaseUser: User | null;
  conversationalMode: boolean;
  setConversationalMode: (value: boolean) => void;
  activeFlow: ConversationFlow;
  openConversation: (flow: ConversationFlow, job?: Job | null) => void;
  openAuthModal: () => void;
  signOut: () => Promise<void>;
  navigate: (tab: Tab) => void;
  notify: (message: string, error?: boolean) => void;
  refresh: () => Promise<void>;
  saveProfile: (profile: Profile) => Promise<void>;
  saveApplication: (jobId: string, status?: Application["status"], notes?: string) => Promise<void>;
  removeApplication: (jobId: string) => Promise<void>;
  deleteLead: (leadId: string) => Promise<void>;
  publishLead: (leadId: string, opportunity: Opportunity) => Promise<Job>;
  importOpportunity: (input: {
    text?: string;
    url?: string;
    file?: File;
  }) => Promise<{ leads: Lead[]; warnings: string[]; mode?: string }>;
  parseProfile: (input: { text?: string; file?: File }) => Promise<{
    profile: Profile;
    questions: string[];
    evidence: { field: string; quote: string }[];
    rawText: string;
    mode: string;
  }>;
  improveWording: (profile: Profile) => Promise<{
    suggestions: { experienceId: string; original: string; proposed: string; reason: string }[];
    questions: string[];
    mode?: string;
  }>;
  searchJobs: (
    role: string,
    location: "Kwara" | "Nigeria remote",
  ) => Promise<{ results: { title: string; url: string; snippet: string }[]; notice?: string }>;
  searchX: (
    role: string,
    location: "Kwara" | "Nigeria remote",
  ) => Promise<{ results: { title: string; url: string; snippet: string }[]; notice?: string }>;
  findLearning: (jobId: string, skill: string) => Promise<LearningResponse>;
  resetWorkspace: () => Promise<void>;
  conversationAdapter: ConversationAdapter;
  selectJob: (job: Job | null) => void;
  targetJob: Job | null;
  setTargetJob: (job: Job | null) => void;
  sharedDraft?: SharedJobDraft | null;
};

const initialWorkspace: Workspace = {
  profile: emptyProfile,
  applications: [],
  leads: [],
  jobs: [],
  cvExports: [],
  conversations: [],
};

export function TalentWorkspace({
  initialFlow,
  initialJobId,
  liveJobs = [],
  sharedDraft = null,
}: {
  initialFlow?: ConversationFlow;
  initialJobId?: string;
  liveJobs?: Job[];
  sharedDraft?: SharedJobDraft | null;
} = {}) {
  const supabase = useMemo(() => createClient(), []);
  const authDialogRef = useRef<HTMLDialogElement | null>(null);

  const [supabaseUser, setSupabaseUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [workspace, setWorkspace] = useState<Workspace>(initialWorkspace);
  const [samples, setSamples] = useState<Job[]>([]);
  const [settings, setSettings] = useState<Settings>({
    ai: "local",
    search: false,
    x: false,
    video: false,
    backend: "supabase",
  });
  const [tab, setTab] = useState<Tab>(sharedDraft ? "import" : initialFlow === "learn" ? "learn" : "guide");
  const [activeFlow, setActiveFlow] = useState<ConversationFlow>(sharedDraft ? "import" : initialFlow || "tailor");
  const [conversationalMode, setConversationalMode] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);
  const [query, setQuery] = useState("");
  const [selectedJob, selectJob] = useState<Job | null>(null);
  const [targetJob, setTargetJob] = useState<Job | null>(null);
  const [menu, setMenu] = useState(false);

  const notify = (message: string, error = false) => setToast({ message, error });
  const offlineScope = supabaseUser?.id || "guest";
  const offline = useOffline(offlineScope);

  async function refreshForUser(activeUser: User | null) {
    if (supabase && activeUser) {
      const data = await fetchSupabaseWorkspace(supabase, activeUser.id);
      const migrated = await syncLocalDraftIntoSupabase(
        supabase,
        activeUser.id,
        data.workspace.profile,
      );
      const finalData = migrated
        ? await fetchSupabaseWorkspace(supabase, activeUser.id)
        : data;
      setWorkspace(finalData.workspace);
      setSamples(finalData.sampleJobs);
      setSettings(finalData.settings);
      setLoadError("");
      if (migrated) {
        notify("Your draft is now saved to your account.");
      }
      return;
    }
    setLoadError("Sign in to open your online workspace.");
  }

  async function refresh() {
    await refreshForUser(supabaseUser);
  }

  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        let user: User | null = null;
        if (supabase) {
          const { data } = await supabase.auth.getUser();
          user = data.user;
        }
        if (!active) return;
        setSupabaseUser(user);
        await refreshForUser(user);
      } catch (e) {
        if (active) setLoadError((e as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void boot();

    if (!supabase) return () => { active = false; };
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      setSupabaseUser(nextUser);
      if (event === "SIGNED_OUT") { window.location.assign("/login"); return; }
      if (nextUser) void refreshForUser(nextUser);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!supabase || !supabaseUser) return;
    return subscribeToWorkspaceChanges(supabase, supabaseUser.id, () => {
      void refreshForUser(supabaseUser);
    });
  }, [supabase, supabaseUser]);

  useEffect(() => {
    const hash = location.hash.slice(1) as Tab;
    if ([...allNavigation.map((n) => n.id), "settings"].includes(hash)) setTab(hash);
    const update = () => {
      const h = location.hash.slice(1) as Tab;
      if ([...allNavigation.map((n) => n.id), "settings"].includes(h)) setTab(h);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  useEffect(() => {
    if (!toast || toast.error) return;
    const timer = setTimeout(() => setToast(null), 6500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const dialog = authDialogRef.current;
    if (!dialog) return;
    if (authModalOpen && !dialog.open) dialog.showModal();
    if (!authModalOpen && dialog.open) dialog.close();
  }, [authModalOpen]);

  const jobs = useMemo(() => [...workspace.jobs, ...liveJobs, ...samples.filter(job => job.isDemo)].filter((job, index, all) => all.findIndex(item => item.id === job.id || (!!job.sourceUrl && item.sourceUrl === job.sourceUrl)) === index), [workspace.jobs, liveJobs, samples]);
  const matches = useMemo(() => rankJobs(workspace.profile, jobs), [workspace.profile, jobs]);

  useEffect(() => {
    if (initialJobId && jobs.length && !targetJob) {
      const found = jobs.find((j) => j.id === initialJobId);
      if (found) setTargetJob(found);
    }
  }, [initialJobId, jobs, targetJob]);

  function navigate(next: Tab) {
    setTab(next);
    location.hash = next;
    setMenu(false);
    selectJob(null);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function openConversation(flow: ConversationFlow, job?: Job | null) {
    setActiveFlow(flow);
    if (job !== undefined) setTargetJob(job);
    navigate(flow === "learn" ? "learn" : flow === "import" ? "import" : "guide");
  }

  useEffect(() => {
    if (!offline.online || !offline.pending || loading) return;
    let cancelled = false;
    (async () => {
      for (const task of getPending(offlineScope)) {
        if (cancelled) return;
        try {
          if (task.type === "save_profile") {
            if (supabase && supabaseUser) await saveProfileToSupabase(supabase, task.data);
            else await api("/api/workspace", { method: "PATCH", body: JSON.stringify({ action: "profile", profile: task.data }) });
          } else if (task.type === "save_application") {
            if (supabase && supabaseUser) await saveApplicationToSupabase(supabase, supabaseUser.id, task.data);
            else await api("/api/workspace", { method: "PATCH", body: JSON.stringify({ action: "application", application: task.data }) });
          } else {
            const res = await fetch("/api/cv", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(task.data) });
            if (!res.ok) throw new Error("Queued PDF export failed.");
            const url = URL.createObjectURL(await res.blob());
            const anchor = document.createElement("a"); anchor.href = url; anchor.download = "TalentKwara-CV.pdf"; anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }
          removePending(offlineScope, task.id);
        } catch { return; }
      }
      if (!cancelled) { await refreshForUser(supabaseUser); notify("Offline edits synced."); }
    })();
    return () => { cancelled = true; };
  }, [offline.online, offline.pending, offlineScope, loading, supabaseUser, supabase]);

  async function saveProfile(profile: Profile) {
    if (!navigator.onLine) {
      addPending(offlineScope, { type: "save_profile", data: profile });
      setWorkspace(w => ({ ...w, profile }));
      notify("Profile edit saved on this device. It will sync when you reconnect.");
      return;
    }
    if (supabase && supabaseUser) {
      await saveProfileToSupabase(supabase, profile);
      await refreshForUser(supabaseUser);
      return;
    }
    const w = await api<Workspace>("/api/workspace", {
      method: "PATCH",
      body: JSON.stringify({ action: "profile", profile }),
    });
    setWorkspace(w);
  }

  async function saveApplication(
    jobId: string,
    status: Application["status"] = "saved",
    notes?: string,
  ) {
    const old = workspace.applications.find((a) => a.jobId === jobId);
    const resolvedNotes = notes ?? old?.notes ?? "";
    if (!navigator.onLine) {
      const application = { jobId, status, notes: resolvedNotes, updatedAt: new Date().toISOString() };
      addPending(offlineScope, { type: "save_application", data: application });
      setWorkspace(w => ({ ...w, applications: [application, ...w.applications.filter(a => a.jobId !== jobId)] }));
      notify("Application edit saved on this device. It will sync when you reconnect.");
      return;
    }
    if (supabase && supabaseUser) {
      const selected = jobs.find(job => job.id === jobId);
      const snapshot = selected ? await ensurePrivateFeedJob(supabase, supabaseUser.id, selected) : null;
      await saveApplicationToSupabase(supabase, supabaseUser.id, {
        jobId: snapshot?.id || jobId,
        status,
        notes: resolvedNotes,
      });
      await refreshForUser(supabaseUser);
      return;
    }
    const w = await api<Workspace>("/api/workspace", {
      method: "PATCH",
      body: JSON.stringify({
        action: "application",
        application: { jobId, status, notes: resolvedNotes },
      }),
    });
    setWorkspace(w);
  }

  async function removeApplication(jobId: string) {
    if (supabase && supabaseUser) {
      await removeApplicationFromSupabase(supabase, supabaseUser.id, jobId);
      await refreshForUser(supabaseUser);
      return;
    }
    await api("/api/workspace", {
      method: "PATCH",
      body: JSON.stringify({ action: "remove_application", jobId }),
    });
    await refreshForUser(null);
  }

  async function deleteLead(leadId: string) {
    if (supabase && supabaseUser) {
      await deleteLeadFromSupabase(supabase, leadId);
      await refreshForUser(supabaseUser);
      return;
    }
    await api("/api/workspace", {
      method: "PATCH",
      body: JSON.stringify({ action: "delete_lead", id: leadId }),
    });
    await refreshForUser(null);
  }

  async function publishLead(leadId: string, opportunity: Opportunity): Promise<Job> {
    if (supabase && supabaseUser) {
      const job = await publishLeadInSupabase(supabase, leadId, opportunity);
      if (sharedDraft) {
        await saveApplicationToSupabase(supabase, supabaseUser.id, { jobId: job.id, status: "saved", notes: "" }).catch(() => null);
      }
      await refreshForUser(supabaseUser);
      return job;
    }
    const res = await api<{ workspace: Workspace; job: Job }>("/api/opportunities", {
      method: "PATCH",
      body: JSON.stringify({ id: leadId, opportunity }),
    });
    setWorkspace(res.workspace);
    if (sharedDraft) {
      await saveApplication(res.job.id, "saved").catch(() => null);
    }
    return res.job;
  }

  async function importOpportunity(input: { text?: string; url?: string; file?: File }) {
    if (supabase && supabaseUser) {
      const res = await importOpportunityWithSupabase(supabase, supabaseUser.id, input);
      await refreshForUser(supabaseUser);
      return res;
    }
    let init: RequestInit;
    if (input.file) {
      const form = new FormData();
      form.append("file", input.file);
      init = { method: "POST", body: form };
    } else {
      init = {
        method: "POST",
        body: JSON.stringify(input.url ? { url: input.url } : { text: input.text || "" }),
      };
    }
    const res = await api<{ leads: Lead[]; warnings: string[]; mode: string }>(
      "/api/opportunities",
      init,
    );
    await refreshForUser(null);
    return res;
  }

  async function parseProfileAction(input: { text?: string; file?: File }) {
    if (supabase && supabaseUser) {
      return parseProfileWithSupabase(supabase, supabaseUser.id, input);
    }
    let init: RequestInit;
    if (input.file) {
      const form = new FormData();
      form.append("file", input.file);
      init = { method: "POST", body: form };
    } else {
      init = { method: "POST", body: JSON.stringify({ text: input.text || "" }) };
    }
    return api<{
      profile: Profile;
      questions: string[];
      evidence: { field: string; quote: string }[];
      rawText: string;
      mode: string;
    }>("/api/profile/parse", init);
  }

  async function improveWording(profile: Profile) {
    if (supabase && supabaseUser) {
      return improveCvWithSupabase(supabase, profile);
    }
    return api<{
      suggestions: { experienceId: string; original: string; proposed: string; reason: string }[];
      questions: string[];
      mode?: string;
    }>("/api/cv/improve", {
      method: "POST",
      body: JSON.stringify({ profile }),
    });
  }

  async function searchJobs(role: string, location: "Kwara" | "Nigeria remote") {
    if (supabase && supabaseUser) {
      return searchJobsWithSupabase(supabase, role, location);
    }
    return api<{ results: { title: string; url: string; snippet: string }[]; notice?: string }>(
      "/api/jobs/search",
      { method: "POST", body: JSON.stringify({ role, location }) },
    );
  }

  async function searchX(role: string, location: "Kwara" | "Nigeria remote") {
    if (supabase && supabaseUser) {
      return searchXWithSupabase(supabase, role, location);
    }
    return api<{ results: { title: string; url: string; snippet: string }[]; notice?: string }>(
      "/api/jobs/x",
      { method: "POST", body: JSON.stringify({ role, location }) },
    );
  }

  async function findLearning(jobId: string, skill: string) {
    if (supabase && supabaseUser) {
      return findLearningWithSupabase(supabase, jobId, skill);
    }
    return api<LearningResponse>("/api/learning", {
      method: "POST",
      body: JSON.stringify({ jobId, skill }),
    });
  }

  async function resetWorkspace() {
    if (supabase && supabaseUser) {
      await resetWorkspaceInSupabase(supabase);
      await api("/api/agents", { method: "DELETE" });
      clearPending(offlineScope);
      await refreshForUser(supabaseUser);
      return;
    }
    await api("/api/workspace", { method: "DELETE" });
    clearPending(offlineScope);
    await refreshForUser(null);
  }

  async function downloadTailoredPdf(jobId?: string, target?: CareerTarget) {
    const res = await fetch("/api/cv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId, target }),
    });
    if (!res.ok) {
      const body = await res.json();
      throw new Error(body.error || "The PDF could not be generated.");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(workspace.profile.name || "candidate").replace(/[^a-z0-9]/gi, "-")}-CV.pdf`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (jobId && !workspace.applications.some((a) => a.jobId === jobId)) {
      await saveApplication(jobId, "preparing");
    }
    await refresh();
  }

  async function persistConversation(record: Omit<ConversationRecord, "id" | "updatedAt">) {
    if (!supabase || !supabaseUser) return;
    const existing = workspace.conversations?.find(
      (c) => c.flow === record.flow && (c.jobId || null) === (record.jobId || null),
    );
    await upsertConversationInSupabase(supabase, supabaseUser.id, {
      id: existing?.id,
      ...record,
    });
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    window.location.assign("/login");
  }

  const conversationAdapter: ConversationAdapter = {
    mode: "workspace",
    isAuthenticated: Boolean(supabaseUser),
    userEmail: supabaseUser?.email || null,
    profile: workspace.profile,
    jobs,
    leads: workspace.leads,
    applications: workspace.applications,
    targetJob,
    onSelectTargetJob: setTargetJob,
    onSaveProfile: saveProfile,
    onParseProfile: parseProfileAction,
    onImproveWording: improveWording,
    onImportOpportunity: importOpportunity,
    onPublishLead: publishLead,
    onSaveApplication: saveApplication,
    onFindLearning: findLearning,
    onDownloadCv: downloadTailoredPdf,
    onPersistConversation: persistConversation,
    onRequestSignIn: () => setAuthModalOpen(true),
  };

  const ctx: AppContext = {
    workspace,
    jobs,
    settings,
    supabaseUser,
    conversationalMode,
    setConversationalMode,
    activeFlow,
    openConversation,
    openAuthModal: () => setAuthModalOpen(true),
    signOut,
    navigate,
    notify,
    refresh,
    saveProfile,
    saveApplication,
    removeApplication,
    deleteLead,
    publishLead,
    importOpportunity,
    parseProfile: parseProfileAction,
    improveWording,
    searchJobs,
    searchX,
    findLearning,
    resetWorkspace,
    conversationAdapter,
    selectJob,
    targetJob,
    setTargetJob,
    sharedDraft,
  };

  const profile = workspace.profile;
  const initials = profile.name
    ? profile.name
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : "TK";
  const currentLabel = [...allNavigation, { id: "settings", label: "Settings" }].find(
    (n) => n.id === tab,
  )?.label;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className={`sidebar ${menu ? "open" : ""}`} aria-label="Main navigation">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <button
            className="brand"
            onClick={() => navigate("overview")}
            aria-label="TalentKwara overview"
          >
            <span className="brand-mark">
              <Leaf size={23} strokeWidth={2.3} />
            </span>
            <span>
              Talent<span className="brand-green">Kwara</span>
            </span>
          </button>
        </div>
        <div className="sidebar-caption">
          <Link href="/" style={{ fontSize: "13px" }}>
            Home
          </Link>
        </div>
        <nav>
          {navigation.map((n) => (
            <button
              key={n.id}
              className={`nav-link ${tab === n.id ? "active" : ""}`}
              onClick={() => navigate(n.id)}
              aria-current={tab === n.id ? "page" : undefined}
            >
              <n.icon size={20} strokeWidth={1.8} />
              <span>{n.label}</span>
              {n.id === "applications" &&
                workspace.applications.filter((a) => a.status !== "archived").length > 0 && (
                  <span className="nav-count">
                    {workspace.applications.filter((a) => a.status !== "archived").length}
                  </span>
                )}
              {n.id === "import" && workspace.leads.some((l) => l.status === "needs_review") && (
                <span className="nav-count">
                  {workspace.leads.filter((l) => l.status === "needs_review").length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <details className="workspace-more" open={supportingNavigation.some(item => item.id === tab) || undefined}>
          <summary>More tools</summary>
          <nav aria-label="Supporting tools">{supportingNavigation.map(item => <button key={item.id} className={`nav-link ${tab === item.id ? "active" : ""}`} onClick={() => navigate(item.id)} aria-current={tab === item.id ? "page" : undefined}><item.icon size={18} /><span>{item.label}</span></button>)}</nav>
        </details>
        <div className="sidebar-bottom">
          <div className="honesty-note">
            <ShieldCheck size={21} />
            <strong>Your experience. Honestly told.</strong>
            <p>Build your CV, find a role, and keep moving.</p>
            <button onClick={() => openConversation("profile")}>
              Work on my CV <ChevronRight size={15} />
            </button>
          </div>
          <button
            className={`nav-link ${tab === "settings" ? "active" : ""}`}
            onClick={() => navigate("settings")}
          >
            <Settings2 size={20} />
            Settings & account
          </button>
          <div className="sidebar-user">
            <span className="avatar">{initials}</span>
            <div>
              <strong>{profile.name || supabaseUser?.email?.split("@")[0] || "Career Desk"}</strong>
              <small>
                {supabaseUser
                  ? "Saved to your account"
                  : "Connecting to your account…"}
              </small>
            </div>
            {supabaseUser ? (
              <button
                className="icon-button"
                aria-label="Sign out"
                onClick={() => void signOut()}
              >
                <LogOut size={17} />
              </button>
            ) : !loading ? (
              <button
                className="icon-button"
                aria-label="Sign in to save your work"
                onClick={() => setAuthModalOpen(true)}
              >
                <LogIn size={17} />
              </button>
            ) : null}
          </div>
        </div>
      </aside>

      {menu && (
        <button
          className="mobile-scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}

      <div className="app-body">
        <header className="topbar">
          <div className="topbar-location">
            <button
              className="icon-button mobile-menu"
              aria-label="Toggle navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={22} /> : <Menu size={22} />}
            </button>
            <span className="breadcrumb">Workspace</span>
            <ChevronRight size={14} />
            <strong>{currentLabel}</strong>
          </div>
          <div className="topbar-actions">
            <form
              className="global-search"
              onSubmit={(e) => {
                e.preventDefault();
                navigate("jobs");
              }}
            >
              <Search size={17} />
              <input
                aria-label="Search opportunities"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search opportunities…"
              />
            </form>
            {!supabaseUser && !loading && (
              <Button variant="secondary" onClick={() => setAuthModalOpen(true)}>
                <LogIn size={16} />
                Sign in
              </Button>
            )}
            <button
              className="icon-button help-button"
              aria-label="Open help and connection settings"
              onClick={() => navigate("settings")}
            >
              <CircleHelp size={21} />
            </button>
            <button
              className="avatar small"
              aria-label="Edit your profile"
              onClick={() => navigate("profile")}
            >
              {initials}
            </button>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="main-content">
          {(!offline.online || offline.pending > 0) && <div className="offline-banner" role="status">{offline.online ? `${offline.pending} edit${offline.pending === 1 ? "" : "s"} waiting to sync.` : `Offline · ${offline.pending} edit${offline.pending === 1 ? "" : "s"} waiting to sync.`}</div>}
          {loadError ? (
            <Empty
              title="Your saved work couldn’t load"
              action={
                <Button
                  onClick={() => {
                    setLoading(true);
                    refresh()
                      .catch((e) => setLoadError((e as Error).message))
                      .finally(() => setLoading(false));
                  }}
                >
                  <RefreshCw size={16} />
                  Try again
                </Button>
              }
            >
              {loadError}
            </Empty>
          ) : loading ? (
            <div className="loading-workspace" aria-busy="true">
              <div className="skeleton title-skeleton" />
              <div className="skeleton hero-skeleton" />
              <div className="skeleton row-skeleton" />
              <div className="skeleton row-skeleton" />
              <p>Opening your career workspace…</p>
            </div>
          ) : (
            <>
              {tab === "overview" && <Overview ctx={ctx} matches={matches} />}
              {(tab === "guide" || tab === "learn") && (
                <section className="career-guide" aria-labelledby="career-guide-title">
                  <header className="career-guide-heading">
                    <div>
                      <h1 id="career-guide-title">{tab === "learn" ? "Turn a skill gap into proof." : "A CV that opens the next door."}</h1>
                      <p>{tab === "learn" ? "Choose a role, focus on one skill, and make something you can show." : "Start with your experience. Shape it for the role you want."}</p>
                    </div>
                    <span className="career-guide-save-state">{supabaseUser ? "Saved to your account" : "Connecting to your account…"}</span>
                  </header>
                  {tab === "guide" && <nav className="cv-task-nav" aria-label="CV steps">{([{flow: "profile", label: "Your experience"}, {flow: "tailor", label: "Tailor & download"}, {flow: "apply", label: "Application note"}] as const).map(item => <button key={item.flow} type="button" aria-pressed={activeFlow === item.flow} onClick={() => setActiveFlow(item.flow)}>{item.label}</button>)}<button type="button" onClick={() => navigate("cv")}>Open CV editor</button></nav>}
                  <ConversationalDesk
                    adapter={conversationAdapter}
                    initialFlow={tab === "learn" ? "learn" : activeFlow}
                    showFlowTabs={false}
                    onFlowChange={next => { setActiveFlow(next); if (next === "learn") navigate("learn"); }}
                  />
                </section>
              )}
              {tab === "jobs" && (
                <JobBoard ctx={ctx} matches={matches} query={query} setQuery={setQuery} />
              )}
              {tab === "profile" && <ProfileEditor ctx={ctx} />}
              {tab === "cv" && <CVStudio ctx={ctx} />}
              {tab === "import" && <OpportunityImport ctx={ctx} />}
              {tab === "applications" && <ApplicationTracker ctx={ctx} />}
              {tab === "settings" && <WorkspaceSettings ctx={ctx} />}
            </>
          )}
          <footer className="workspace-footer">
            <span>Made for Kwara talent. Your next move starts here.</span>
            <span>
              <ShieldCheck size={14} />
              Facts first. Always.
            </span>
          </footer>
        </main>
      </div>

      <dialog
        ref={authDialogRef}
        className="auth-dialog"
        aria-labelledby="workspace-auth-title"
        onClose={() => setAuthModalOpen(false)}
      >
        <div className="auth-dialog-head">
          <h1 id="workspace-auth-title">Sign in to TalentKwara</h1>
          <button
            type="button"
            className="icon-button"
            aria-label="Close sign in dialog"
            onClick={() => setAuthModalOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="auth-dialog-body">
          <AuthCard
            nextPath="/app"
            compact
            onSignedIn={() => {
              setAuthModalOpen(false);
            }}
          />
        </div>
      </dialog>

      {selectedJob && <JobDetail ctx={ctx} job={selectedJob} close={() => selectJob(null)} />}
      {toast && <Toast text={toast.message} error={toast.error} close={() => setToast(null)} />}
    </div>
  );
}

export function ModeSwitchBar({
  ctx,
  flow,
  conversationalLabel = "Guided steps",
  editorLabel = "Edit details",
}: {
  ctx: AppContext;
  flow: ConversationFlow;
  conversationalLabel?: string;
  editorLabel?: string;
}) {
  return (
    <div className="mode-bar">
      <div className="segmented" role="group" aria-label="Workflow style">
        <button
          type="button"
          className={ctx.conversationalMode ? "selected" : ""}
          onClick={() => ctx.setConversationalMode(true)}
        >
          {conversationalLabel}
        </button>
        <button
          type="button"
          className={!ctx.conversationalMode ? "selected" : ""}
          onClick={() => ctx.setConversationalMode(false)}
        >
          {editorLabel}
        </button>
      </div>
    </div>
  );
}

function Overview({ ctx, matches }: { ctx: AppContext; matches: Match[] }) {
  const p = ctx.workspace.profile;
  const ready = readiness(p);
  const recommended = matches
    .filter((m) => m.eligibility !== "ineligible" && (!p.confirmed || m.score >= 60))
    .slice(0, 3);
  const tasks = [
    {
      label: "Add your skills and experience",
      done: p.skills.length > 0 && !!(p.experience.length || p.projects),
      flow: "profile" as ConversationFlow,
    },
    {
      label: "Review and confirm your profile",
      done: p.confirmed,
      flow: "profile" as ConversationFlow,
    },
    {
      label: "Tailor and export your first CV",
      done: !!ctx.workspace.cvExports?.length,
      flow: "tailor" as ConversationFlow,
    },
  ];
  return (
    <>
      <PageTitle
        title={
          p.name
            ? `Welcome${p.isDemo ? " to your sample workspace" : `, ${p.name.split(" ")[0]}`}.`
            : "A little direction. A lot of possibility."
        }
        description="Your CV, applications, and next steps in one place."
        action={
          <Button variant="secondary" onClick={() => ctx.openConversation("import")}>
            <Plus size={17} />
            Import a vacancy
          </Button>
        }
      />

      <section className="welcome-panel">
        <div className="welcome-copy">
          <h2>
            Your next chapter,
            <br />
            <span>closer than you think.</span>
          </h2>
          <p>
            Turn what you know into a CV you’re proud of.
            <br className="desktop-break" /> Find work in Kwara and opportunities beyond it.
          </p>
          <div className="button-row">
            <Button onClick={() => ctx.openConversation(p.confirmed ? "tailor" : "profile")}>
              <MessageSquareText size={18} />
              {p.confirmed ? "Tailor my CV" : "Build my CV"}
            </Button>
            <button className="text-button" onClick={() => ctx.navigate("profile")}>
              <Upload size={17} />
              Upload an existing CV
            </button>
          </div>
        </div>
        <div className="welcome-workflow">
          <div className="workflow-label">
            <span className="small-leaf">
              <Leaf size={17} />
            </span>
            Your career, step by step
          </div>
          <button onClick={() => ctx.openConversation("profile")}>
            <span className="step-icon">
              <UserRound size={20} />
            </span>
            <span>
              <strong>Start with your story</strong>
              <small>Formal or informal. One question at a time.</small>
            </span>
            <ChevronRight size={17} />
          </button>
          <button onClick={() => ctx.openConversation("import")}>
            <span className="step-icon">
              <Link2 size={20} />
            </span>
            <span>
              <strong>Verify a WhatsApp or X post</strong>
              <small>Extract details, check destination, see fit.</small>
            </span>
            <ChevronRight size={17} />
          </button>
          <button onClick={() => ctx.openConversation("apply")}>
            <span className="step-icon">
              <FileText size={20} />
            </span>
            <span>
              <strong>Tailor CV & prepare message</strong>
              <small>Honest emphasis, document checklist, skill coaching.</small>
            </span>
            <ChevronRight size={17} />
          </button>
        </div>
      </section>
      <div className="overview-columns">
        <section className="opportunity-section">
          <div className="section-heading">
            <div>
              <h2>{p.confirmed ? "Opportunities worth a look" : "Explore what’s possible"}</h2>
              <p>
                {p.confirmed
                  ? "Ranked using the skills you’ve confirmed."
                  : "Browse live opportunities, then confirm your experience to see your fit."}
              </p>
            </div>
            <button className="text-button" onClick={() => ctx.navigate("jobs")}>
              View all <ChevronRight size={16} />
            </button>
          </div>
          <div className="compact-job-list">
            {!recommended.length && (
              <Empty
                title="No strong matches yet"
                action={
                  <Button variant="secondary" onClick={() => ctx.navigate("jobs")}>
                    Explore all roles
                  </Button>
                }
              >
                Add relevant experience or import a different opportunity. We won’t fill this space with weak recommendations.
              </Empty>
            )}
            {recommended.map((m) => (
              <button
                className="compact-job"
                key={m.job.id}
                onClick={() => ctx.selectJob(m.job)}
              >
                <span
                  className={`job-symbol ${
                    m.job.category === "Marketing"
                      ? "mint"
                      : m.job.category === "Customer service"
                        ? "peach"
                        : "lavender"
                  }`}
                >
                  {m.job.category === "Marketing" ? (
                    <Sparkles size={23} />
                  ) : m.job.workMode === "remote" ? (
                    <Globe2 size={23} />
                  ) : (
                    <BriefcaseBusiness size={23} />
                  )}
                </span>
                <span className="compact-job-info">
                  <strong>{m.job.title}</strong>
                  <span className="compact-company">
                    {m.job.company}
                    <Tag tone={m.job.isDemo ? "neutral" : "blue"}>
                      {m.job.isDemo ? "Sample vacancy" : "Imported lead"}
                    </Tag>
                  </span>
                  <span className="job-meta">
                    <MapPin size={13} />
                    {m.job.location}
                    <span className="meta-divider" />
                    {m.job.workMode === "unknown" ? "Work mode unclear" : m.job.workMode}
                  </span>
                </span>
                <span className="compact-job-end">
                  {p.confirmed ? (
                    <span className={`fit-label ${m.score >= 80 ? "strong" : ""}`}>
                      {m.score}
                      <small>/100 fit</small>
                    </span>
                  ) : null}
                  <ChevronRight size={17} />
                </span>
              </button>
            ))}
          </div>
          <p className="sample-footnote">
            <BookOpen size={14} />
            {ctx.workspace.jobs.length
              ? "Imported leads appear alongside clearly labelled sample roles."
              : "Check the original source before applying. Practice roles are labelled as samples."}
          </p>
        </section>
        <aside className="next-step-panel">
          <div className="section-heading">
            <h2>Your next steps</h2>
            <span className="readiness">{ready}%</span>
          </div>
          <p className="readiness-caption">Profile completeness</p>
          <div
            className="progress-track"
            role="progressbar"
            aria-label="Profile completeness"
            aria-valuenow={ready}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${ready}%` }} />
          </div>
          <p>A stronger profile makes finding your fit easier.</p>
          <div className="task-list">
            {tasks.map((t) => (
              <button key={t.label} onClick={() => ctx.openConversation(t.flow)}>
                <span className={`task-check ${t.done ? "done" : ""}`}>
                  {t.done && <Check size={13} />}
                </span>
                <span>{t.label}</span>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
          {!p.name && (
            <button
              className="sample-link"
              onClick={async () => {
                try {
                  await ctx.saveProfile(sampleProfile);
                  ctx.notify(
                    "Sample profile loaded. All details are fictional; replace them before applying.",
                  );
                } catch (e) {
                  ctx.notify((e as Error).message, true);
                }
              }}
            >
              Just exploring? Try a sample profile
            </button>
          )}
        </aside>
      </div>
      <details className="workspace-progress-details"><summary>Your progress and saved activity</summary><ImpactDashboard workspace={ctx.workspace} /></details>
      <AgentWorkflow workspace={ctx.workspace} jobs={ctx.jobs} />
      <section className="import-banner">
        <div className="import-banner-icon">
          <Link2 size={25} />
        </div>
        <div>
          <h3>Found a job in a post or video?</h3>
          <p>Walk through it conversationally. Review the source details step by step.</p>
        </div>
        <Button variant="secondary" onClick={() => ctx.openConversation("import")}>
          Review a job post
        </Button>
      </section>
    </>
  );
}
