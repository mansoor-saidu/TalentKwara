"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { ArrowDownRight, ArrowUpRight, FilePlus2, FileText, Leaf, Mic2, MoveUpRight, Play, Sparkles, Target, UploadCloud } from "lucide-react";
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
import { ShareJobHelp } from "./share-job-help";
import { PasteButton } from "./paste-button";
import { CareerMicroIcon } from "./career-micro-icon";
import { PublicHeader } from "./public-header";
import { PublicJobs } from "./public-jobs";
import type { JobFeedStatus } from "@/lib/job-sources";
import { matchJob } from "@/lib/matching";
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

type SpeechRecognizer = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>>; resultIndex: number }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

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

export type CareerJourney = "upload" | "get" | "gap" | "post";

export function HomePage({ initialJobs, journey = null, jobsPage = false, feedSources = [], initialImportUrl = "", initialImportText = "", initialJobId }: { initialJobs: Job[]; journey?: CareerJourney | null; jobsPage?: boolean; feedSources?: JobFeedStatus[]; initialImportUrl?: string; initialImportText?: string; initialJobId?: string }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [targetJob, setTargetJob] = useState<Job | null>(initialJobs.find(job => job.id === initialJobId) || initialJobs[0] || null);
  const [hasCv, setHasCv] = useState<boolean | null>(null);
  const [uploadTask, setUploadTask] = useState<"tailor" | "enhance" | "match">("tailor");
  const [targetRole, setTargetRole] = useState("");
  const [salaryRange, setSalaryRange] = useState("");
  const [voiceNotes, setVoiceNotes] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [roleNotice, setRoleNotice] = useState("");
  const [intakeRevision, setIntakeRevision] = useState(0);
  const [deskFlow, setDeskFlow] = useState<ConversationFlow | null>(null);
  const deskRef = useRef<HTMLDivElement>(null);
  function continueInDesk(flow: ConversationFlow = "tailor") { setDeskFlow(flow); setIntakeRevision(value => value + 1); deskRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" }); }
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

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
        setJobs([...initialJobs, ...ws.workspace.jobs].filter((job, index, list) => !job.isDemo && list.findIndex(item => item.id === job.id) === index));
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
    onDownloadCv: async (jobId?: string, target?: { role: string; skills: string[] }) => {
      const response = await fetch("/api/cv", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobId, target }) });
      if (!response.ok) { const result = await response.json(); throw new Error(result.error || "Your PDF could not be created. Please try again."); }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${profile.name.replace(/[^a-zA-Z0-9-]/g, "-") || "TalentKwara"}-CV.pdf`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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

  const boardRows = jobs.filter((job) => job.eligibleCountries.includes("Nigeria") && job.status !== "closed").slice(0, 4);
  const skillMatches = profile.confirmed ? boardRows.map((job) => matchJob(profile, job)) : [];
  const gapSkills = [...new Set(skillMatches.flatMap((match) => match.missing))].slice(0, 5);
  const commonSkills = [...new Set(boardRows.flatMap((job) => job.requiredSkills))].slice(0, 5);

  function toggleVoice() {
    if (listening) { recognitionRef.current?.stop(); return; }
    const browser = window as Window & { SpeechRecognition?: new () => SpeechRecognizer; webkitSpeechRecognition?: new () => SpeechRecognizer };
    const Constructor = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Constructor) { setVoiceError("Voice input is unavailable in this browser. Type your answer below instead."); return; }
    const recognition = new Constructor();
    recognition.lang = "en-NG";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const words = Array.from(event.results).slice(event.resultIndex).map((result) => result[0]?.transcript || "").join(" ");
      setVoiceNotes((current) => `${current} ${words}`.trim());
    };
    recognition.onerror = () => setVoiceError("The microphone stopped. You can keep typing your answer.");
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setVoiceError("");
    recognition.start();
    setListening(true);
  }

  async function useVoiceNotes() {
    if (!voiceNotes.trim()) { setVoiceError("Add a few details about your work or skills first."); return; }
    setVoiceBusy(true);
    setVoiceError("");
    try {
      const result = await adapter.onParseProfile({ text: voiceNotes });
      await adapter.onSaveProfile({ ...profile, ...result.profile, confirmed: false });
      setIntakeRevision((current) => current + 1);
    } catch (error) {
      setVoiceError((error as Error).message);
    } finally { setVoiceBusy(false); }
  }

  async function saveTargetRole() {
    const role = targetRole.trim();
    if (!role) { setRoleNotice("Type a role first."); return; }
    try {
      await adapter.onSaveProfile({ ...profile, targetRoles: [role, ...profile.targetRoles.filter((item) => item.toLowerCase() !== role.toLowerCase())].slice(0, 10) });
      setRoleNotice("Role saved. Confirm your CV facts before tailoring a PDF.");
      setIntakeRevision((current) => current + 1);
    } catch (error) { setRoleNotice((error as Error).message); }
  }

  return (
    <div className={`tk-new-home ${journey ? "tk-task-page" : "tk-landing-page"}`}>
      <a href="#main-content" className="tk-skip">Skip to main content</a>
      <PublicHeader signedIn={Boolean(user)} />
      <main id="main-content">
        {jobsPage && <PublicJobs jobs={jobs} sources={feedSources} />}
        {!journey && !jobsPage && <>
        <section className="tk-new-hero" aria-labelledby="home-title">
          <div className="container tk-new-hero-inner">
            <div className="tk-new-hero-copy">

              <h1 id="home-title">Your experience.<br /><span>Your next opportunity.</span></h1>
              <p>Tailor your CV, find relevant jobs, and build the skills to move forward.</p><div className="tk-hero-cta"><Link href="/upload-resume">Tailor my CV <ArrowUpRight size={18} aria-hidden="true" /></Link><Link href="/jobs">Find jobs</Link></div>
              <div className="tk-new-hero-note"><span className="tk-new-note-rule" />Made for talent in Kwara and beyond.</div>
            </div>
            <div className="tk-new-actions" aria-label="Choose how to begin">
              <Link href="/upload-resume" className="tk-new-action tk-new-action-primary">
                <span className="tk-new-action-icon"><CareerMicroIcon kind="upload" /></span>
                <span className="tk-new-action-text"><strong>Upload resume</strong><small>Already have a CV? Make it work harder.</small></span>
                <span className="tk-new-action-arrow"><ArrowUpRight size={24} /></span>
              </Link>
              <Link href="/get-resume" className="tk-new-action">
                <span className="tk-new-action-icon"><CareerMicroIcon kind="resume" /></span>
                <span className="tk-new-action-text"><strong>Get a resume</strong><small>Start from your experience, even without a CV.</small></span>
                <span className="tk-new-action-arrow"><ArrowUpRight size={24} /></span>
              </Link>
              <Link href="/close-skill-gap" className="tk-new-action">
                <span className="tk-new-action-icon"><CareerMicroIcon kind="skills" /></span>
                <span className="tk-new-action-text"><strong>Close skill gap</strong><small>Find the next skill worth learning.</small></span>
                <span className="tk-new-action-arrow"><ArrowUpRight size={24} /></span>
              </Link>
              <p className="tk-new-actions-foot">No account needed to begin <ArrowDownRight size={15} /></p>
            </div>
          </div>
          <div className="tk-new-speedline"><span>Talent is in Kwara. Opportunity should be too.</span></div>
        </section>
        </>}

        {journey && <section className="tk-new-journey" aria-labelledby="journey-title">
          <div className="container tk-new-journey-grid">
            <div className="tk-new-journey-intro">
              <Link href="/" className="tk-new-back">All options</Link>
              <h2 id="journey-title">{journey === "post" ? "Share an opportunity." : journey === "upload" ? "A CV for your next role." : journey === "get" ? "Let's build your CV." : "Your next skill, made clear."}</h2>
              <p>{journey === "post" ? "Bring a job link, post, flyer or video. Review the details before saving. No account needed." : journey === "upload" ? "Upload your CV, confirm your experience, and tailor a PDF for the role you want. No sign-in needed." : journey === "get" ? "Start with an old CV or answer a few questions. Edit your details before exporting a PDF." : "Compare your confirmed skills with job requirements and choose a practical next step."}</p>
              {journey !== "post" && <ol className="tk-journey-progress" aria-label="Your career journey"><li aria-current={!profile.confirmed ? "step" : undefined}><span>1</span>Confirm your experience</li><li aria-current={profile.confirmed ? "step" : undefined}><span>2</span>{journey === "gap" ? "Choose a skill" : "Tailor & download"}</li><li><span>3</span>{journey === "gap" ? "Practise with a purpose" : "Find your next role"}</li></ol>}
              {journey === "upload" && profile.confirmed && <div className="tk-new-task-list" role="group" aria-label="What to do with your CV">
                {([
                  ["tailor", "Tailor for a role", "Bring relevant, real experience to the front."],
                  ["enhance", "Enhance the wording", "Review wording and keep your facts accurate."],
                  ["match", "Match with jobs", "See relevant openings once your CV is confirmed."],
                ] as const).map(([id, title, detail]) => <button type="button" key={id} className={uploadTask === id ? "is-selected" : ""} aria-pressed={uploadTask === id} onClick={() => setUploadTask(id)}><strong>{title}</strong><span>{detail}</span></button>)}
                {uploadTask === "tailor" && <label className="tk-new-field">Role you want<input value={targetRole} onChange={(event) => setTargetRole(event.target.value)} placeholder="e.g. Customer support specialist" /><span>Use this when reviewing your CV. The PDF only uses facts you confirm.</span></label>}
                {uploadTask === "tailor" && <div className="tk-new-role-save"><button type="button" onClick={() => void saveTargetRole()}>Save target role</button><span role="status">{roleNotice}</span></div>}
                {uploadTask === "enhance" && <p className="tk-new-inline-note">Use the resume desk to review the wording and download your PDF. Your original experience stays yours.</p>}
                {uploadTask === "match" && <p className="tk-new-inline-note">Confirm your CV to compare it with available job requirements.</p>}
              </div>}
              {journey === "get" && <div className="tk-new-choice"><p>Do you have an older CV?</p><div><button type="button" aria-pressed={hasCv === true} onClick={() => setHasCv(true)}>Yes, I have one</button><button type="button" aria-pressed={hasCv === false} onClick={() => setHasCv(false)}>No, start fresh</button></div>{hasCv === false && <div className="tk-new-voice"><div className="tk-field-heading"><label htmlFor="voice-notes">Tell us what work you have done, the tools you use, and the role you want.</label><PasteButton label="experience notes" onPaste={setVoiceNotes} /></div><textarea id="voice-notes" value={voiceNotes} onChange={(event) => setVoiceNotes(event.target.value)} placeholder="I worked in a shop, managed stock and helped customers..." rows={4} /><div><button type="button" onClick={toggleVoice} aria-pressed={listening}><Mic2 size={17} /> {listening ? "Stop recording" : "Use microphone"}</button><button type="button" onClick={() => void useVoiceNotes()} disabled={voiceBusy}>{voiceBusy ? "Reading your notes..." : "Use my answers"}</button></div>{voiceError && <p role="alert">{voiceError}</p>}<small>Review and edit the extracted facts in the Resume Desk before confirming.</small></div>}</div>}
              {journey === "gap" && <div className="tk-new-gap-fields"><label className="tk-new-field">Target salary range<input value={salaryRange} onChange={(event) => setSalaryRange(event.target.value)} placeholder="e.g. ₦150,000–₦250,000 per month" /><span>Use this to compare listings. Salary availability varies by role.</span></label>{gapSkills.length > 0 && <div className="tk-new-gap-results"><strong>Skills to learn for your matched roles</strong><ul>{gapSkills.map((skill) => <li key={skill}>{skill}</li>)}</ul></div>}{commonSkills.length > 0 && <div className="tk-new-gap-results"><strong>Common skills in current listings</strong><ul>{commonSkills.map((skill) => <li key={skill}>{skill}</li>)}</ul></div>}</div>}
              {journey === "upload" && profile.confirmed && (uploadTask === "match" ? <Link className="tk-new-next" href="/jobs">Explore jobs <MoveUpRight size={17} /></Link> : <button type="button" className="tk-new-next" onClick={() => continueInDesk("tailor")}>Tailor and download PDF <MoveUpRight size={17} /></button>)}
              {journey === "get" && profile.confirmed && <div className="tk-new-finish-actions"><button type="button" className="tk-new-next" onClick={() => continueInDesk("tailor")}>Edit and download your PDF <MoveUpRight size={17} /></button><Link href="/login">Optional: save across devices</Link></div>}
              {journey === "gap" && profile.confirmed && <button type="button" className="tk-new-next" onClick={() => continueInDesk("learn")}>Choose a learning step <MoveUpRight size={17} /></button>}

            </div>
            {(journey !== "get" || hasCv !== null || Boolean(profile.name)) && <div className="tk-new-desk-shell" ref={deskRef}><div className="tk-new-desk-top"><span>{journey === "post" ? "Job link review" : journey === "gap" ? "Skill guide" : "Resume desk"}</span><span>{initialImportUrl || initialImportText ? "Shared draft: review before importing" : "No signup to start"}</span></div><ConversationalDesk key={`${journey}-${intakeRevision}`} adapter={adapter} initialFlow={deskFlow || (journey === "post" ? "import" : profile.confirmed ? journey === "gap" ? "learn" : "tailor" : "profile")} initialImportMode={journey === "post" && (initialImportUrl || !initialImportText) ? "url" : "text"} initialImportUrl={initialImportUrl} initialImportText={initialImportText} compact={true} showFlowTabs={false} />{journey === "post" && <ShareJobHelp />}</div>}
              <div className="tk-journey-help"><strong>{journey === "post" ? "Review before publishing" : "Your work, your pace"}</strong><p>{journey === "post" ? "Keep the original source. Some openings need admin review before appearing publicly." : "Work here without an account. Sign in only when you want to keep everything across devices."}</p></div>
          </div>
        </section>}

        {journey && journey !== "post" && <nav className="container tk-journey-next" aria-label="Continue your career journey"><div><strong>Keep moving forward.</strong><p>Your CV is one part of the journey.</p></div><Link href="/jobs">Find jobs <ArrowUpRight size={17} /></Link><Link href="/app#applications">Follow up applications <ArrowUpRight size={17} /></Link><Link href="/close-skill-gap">Learn a skill <ArrowUpRight size={17} /></Link></nav>}
        {!journey && !jobsPage && <>
        <section id="how-it-works" className="tk-new-process"><div className="container"><div className="tk-new-section-head"><h2>From where you are to what’s next.</h2><p>One clear step at a time, with your real experience at the centre.</p></div><div className="tk-new-process-grid"><div><span className="tk-new-step">01</span><FileText size={29} /><h3>Bring your story</h3><p>Upload a CV or talk through the work you’ve done.</p></div><div><span className="tk-new-step">02</span><Sparkles size={29} /><h3>Make it sharper</h3><p>Review suggested wording, then confirm every claim.</p></div><div><span className="tk-new-step">03</span><Target size={29} /><h3>Move with purpose</h3><p>Find a role, export your CV, or learn a missing skill.</p></div></div></div></section>

        <section id="jobs" className="tk-new-jobs"><div className="container"><div className="tk-new-section-head"><h2>Find your next opportunity.</h2><p>Browse roles, check the source, and see which skills employers need.</p></div><Link href="/jobs" className="tk-new-all-jobs">Browse jobs <ArrowUpRight size={17} /></Link></div></section>

        <section id="post-job" className="tk-new-post"><div className="container tk-new-post-inner"><div><div className="tk-new-post-icon"><Play size={21} fill="currentColor" /></div><h2>Know about an opening?</h2><p>Add the text, link, flyer or video, then check the job details.</p></div><div className="tk-new-post-actions"><Link href="/post-job" className="tk-new-post-button">Post a job listing <ArrowUpRight size={19} /></Link><span>Some openings may need admin review before appearing publicly.</span></div></div></section>
        </>}
      </main>
      <footer className="tk-new-footer"><div className="container"><Link href="/" className="tk-new-wordmark">Talent<span>Kwara</span></Link><p>Real experience. Better opportunities.</p><nav aria-label="Footer"><Link href="/add-to-ios">Add to iOS</Link><Link href="/app">Workspace</Link><Link href="/login">Sign in</Link></nav></div></footer>
    </div>
  );
}
