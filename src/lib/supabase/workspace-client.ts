import type { SupabaseClient } from "@supabase/supabase-js";
import { demoJobs } from "@/lib/demo";
import type { LearningResponse } from "@/lib/learning";
import type {
  Application,
  ConversationFlow,
  ConversationRecord,
  ConversationTurn,
  Job,
  Lead,
  Opportunity,
  Profile,
  Settings,
  Workspace,
} from "@/lib/schemas";
import type { Database, Json, Tables } from "./database.types";
import {
  rowToApplication,
  rowToConversation,
  rowToCvExport,
  rowToJob,
  rowToLead,
  rowToProfile,
} from "./mappers";

type TypedClient = SupabaseClient<Database>;

const DRAFT_STORAGE_KEY = "talentkwara_onboarding_draft_v1";

export type LocalOnboardingDraft = {
  profile: Profile;
  conversations: ConversationRecord[];
  updatedAt: string;
};

export function readLocalDraft(): LocalOnboardingDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LocalOnboardingDraft;
  } catch {
    return null;
  }
}

export function writeLocalDraft(draft: LocalOnboardingDraft) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

export function clearLocalDraft() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

async function unwrapEdge<T>(
  supabase: TypedClient,
  fnName: "tk-ai" | "tk-discover",
  payload: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fnName, { body: payload });
  if (error) {
    let message = error.message || "The Supabase Edge Function failed.";
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      try {
        const body = await ctx.clone().json();
        if (body?.error) message = String(body.error);
      } catch {
        // Keep original message.
      }
    }
    throw new Error(message);
  }
  return data as T;
}

export async function fetchSharedSampleJobs(supabase: TypedClient | null): Promise<Job[]> {
  if (!supabase) return demoJobs;
  const { data, error } = await supabase
    .from("jobs")
    .select("*")
    .is("owner_id", null)
    .order("created_at", { ascending: true });
  if (error || !data?.length) return demoJobs;
  return data.map(rowToJob);
}

export async function fetchSupabaseWorkspace(
  supabase: TypedClient,
  userId: string,
): Promise<{ workspace: Workspace; sampleJobs: Job[]; settings: Settings }> {
  const [profileRes, expRes, leadsRes, jobsRes, appsRes, exportsRes, convRes, settingsRes] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase
        .from("experiences")
        .select("*")
        .eq("user_id", userId)
        .order("position", { ascending: true }),
      supabase
        .from("leads")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("jobs").select("*").order("created_at", { ascending: false }),
      supabase
        .from("applications")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false }),
      supabase
        .from("cv_exports")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("conversations")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(30),
      unwrapEdge<Settings>(supabase, "tk-ai", { action: "settings" }).catch(
        (): Settings => ({ ai: "local", search: false, x: false, video: false }),
      ),
    ]);

  const allJobs = jobsRes.data || [];
  const sampleJobs = allJobs.filter((j) => j.owner_id === null).map(rowToJob);
  const ownedJobs = allJobs.filter((j) => j.owner_id === userId).map(rowToJob);

  return {
    workspace: {
      profile: rowToProfile(profileRes.data, expRes.data || []),
      leads: (leadsRes.data || []).map(rowToLead),
      jobs: ownedJobs,
      applications: (appsRes.data || []).map(rowToApplication),
      cvExports: (exportsRes.data || []).map(rowToCvExport),
      conversations: (convRes.data || []).map(rowToConversation),
    },
    sampleJobs: sampleJobs.length ? sampleJobs : demoJobs,
    settings: { ...settingsRes, backend: "supabase" },
  };
}

export async function saveProfileToSupabase(supabase: TypedClient, profile: Profile) {
  const { error } = await supabase.rpc("save_profile", {
    p: profile as unknown as Json,
  });
  if (error) throw new Error(error.message);
}

export async function saveApplicationToSupabase(
  supabase: TypedClient,
  userId: string,
  application: { jobId: string; status: Application["status"]; notes: string },
) {
  const { error } = await supabase.from("applications").upsert(
    {
      user_id: userId,
      job_id: application.jobId,
      status: application.status,
      notes: application.notes,
    },
    { onConflict: "user_id,job_id" },
  );
  if (error) throw new Error(error.message);
}

export async function removeApplicationFromSupabase(
  supabase: TypedClient,
  userId: string,
  jobId: string,
) {
  const { error } = await supabase
    .from("applications")
    .delete()
    .eq("user_id", userId)
    .eq("job_id", jobId);
  if (error) throw new Error(error.message);
}

export async function deleteLeadFromSupabase(supabase: TypedClient, leadId: string) {
  const { error } = await supabase.from("leads").delete().eq("id", leadId);
  if (error) throw new Error(error.message);
}

export async function publishLeadInSupabase(
  supabase: TypedClient,
  leadId: string,
  opportunity: Opportunity,
): Promise<Job> {
  const { data, error } = await supabase.rpc("publish_lead", {
    lead_id: leadId,
    opportunity: opportunity as unknown as Json,
  });
  if (error || !data?.length) {
    throw new Error(error?.message || "Could not publish this reviewed opportunity.");
  }
  return rowToJob(data[0] as Tables<"jobs">);
}

export async function resetWorkspaceInSupabase(supabase: TypedClient) {
  const { error } = await supabase.rpc("reset_workspace");
  if (error) throw new Error(error.message);
}

async function readApi<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "The request failed.");
  return body as T;
}

export async function parseProfileWithSupabase(
  _supabase: TypedClient,
  _userId: string,
  input: { text?: string; file?: File },
): Promise<{ profile: Profile; questions: string[]; evidence: { field: string; quote: string }[]; rawText: string; mode: string }> {
  if (input.file) {
    const form = new FormData();
    form.append("file", input.file);
    return readApi("/api/profile/parse", { method: "POST", body: form });
  }
  return readApi("/api/profile/parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: input.text || "" }) });
}

export async function improveCvWithSupabase(_supabase: TypedClient, profile: Profile) {
  return readApi<{ suggestions: { experienceId: string; original: string; proposed: string; reason: string }[]; questions: string[]; mode: string }>("/api/cv/improve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile }) });
}

export async function importOpportunityWithSupabase(
  _supabase: TypedClient,
  _userId: string,
  input: { text?: string; url?: string; file?: File },
): Promise<{ leads: Lead[]; warnings: string[]; mode: string }> {
  if (input.file) {
    const form = new FormData();
    form.append("file", input.file);
    return readApi("/api/opportunities", { method: "POST", body: form });
  }
  return readApi("/api/opportunities", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.url ? { url: input.url } : { text: input.text || "" }) });
}

export async function searchJobsWithSupabase(
  supabase: TypedClient,
  role: string,
  location: "Kwara" | "Nigeria remote",
) {
  return unwrapEdge<{
    results: { title: string; url: string; snippet: string }[];
    notice: string;
  }>(supabase, "tk-discover", { action: "search_jobs", role, location });
}

export async function searchXWithSupabase(
  supabase: TypedClient,
  role: string,
  location: "Kwara" | "Nigeria remote",
) {
  return unwrapEdge<{
    results: { title: string; url: string; snippet: string }[];
    notice: string;
  }>(supabase, "tk-discover", { action: "search_x", role, location });
}

export async function findLearningWithSupabase(
  supabase: TypedClient,
  jobId: string,
  skill: string,
): Promise<LearningResponse> {
  return unwrapEdge<LearningResponse>(supabase, "tk-discover", {
    action: "learning",
    jobId,
    skill,
  });
}

export async function upsertConversationInSupabase(
  supabase: TypedClient,
  userId: string,
  input: {
    id?: string;
    flow: ConversationFlow;
    jobId?: string | null;
    messages: ConversationTurn[];
    state: Record<string, unknown>;
    status: "active" | "done";
  },
): Promise<ConversationRecord> {
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    user_id: userId,
    flow: input.flow,
    job_id: input.jobId || null,
    messages: input.messages as unknown as NonNullable<Json>,
    state: input.state as unknown as NonNullable<Json>,
    status: input.status,
  };
  const { data, error } = await supabase
    .from("conversations")
    .upsert(payload)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return rowToConversation(data);
}

export async function syncLocalDraftIntoSupabase(
  supabase: TypedClient,
  userId: string,
  existingProfile: Profile,
): Promise<boolean> {
  const draft = readLocalDraft();
  if (!draft) return false;
  let synced = false;
  const hasDraftFacts =
    Boolean(draft.profile.name.trim()) ||
    draft.profile.skills.length > 0 ||
    draft.profile.experience.length > 0;
  const existingEmpty =
    !existingProfile.name.trim() &&
    existingProfile.skills.length === 0 &&
    existingProfile.experience.length === 0;

  if (hasDraftFacts && existingEmpty) {
    await saveProfileToSupabase(supabase, draft.profile);
    synced = true;
  }
  for (const conv of draft.conversations.slice(0, 5)) {
    await upsertConversationInSupabase(supabase, userId, {
      flow: conv.flow,
      jobId: conv.jobId,
      messages: conv.messages,
      state: conv.state,
      status: conv.status,
    }).catch(() => null);
    synced = true;
  }
  clearLocalDraft();
  return synced;
}

export function subscribeToWorkspaceChanges(
  supabase: TypedClient,
  userId: string,
  onRemoteUpdate: () => void,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const scheduleRefresh = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(onRemoteUpdate, 250);
  };

  const channel = supabase
    .channel(`tk-workspace-${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "leads", filter: `user_id=eq.${userId}` },
      scheduleRefresh,
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "jobs", filter: `owner_id=eq.${userId}` },
      scheduleRefresh,
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "applications", filter: `user_id=eq.${userId}` },
      scheduleRefresh,
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "cv_exports", filter: `user_id=eq.${userId}` },
      scheduleRefresh,
    )
    .subscribe();

  return () => {
    if (timer) clearTimeout(timer);
    void supabase.removeChannel(channel);
  };
}
