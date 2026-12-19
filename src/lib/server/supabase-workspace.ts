import type { SupabaseClient, User } from "@supabase/supabase-js";
import { demoJobs } from "@/lib/demo";
import type { Job, Workspace } from "@/lib/schemas";
import type { Database } from "@/lib/supabase/database.types";
import {
  rowToApplication,
  rowToConversation,
  rowToCvExport,
  rowToJob,
  rowToLead,
  rowToProfile,
} from "@/lib/supabase/mappers";
import { createServerSupabaseClient, hasSupabaseAuthCookie } from "@/lib/supabase/server";

let sharedJobsCache: { jobs: Job[]; expiresAt: number } | null = null;

export async function getAuthenticatedSupabase(): Promise<{
  supabase: SupabaseClient<Database>;
  user: User;
} | null> {
  if (!(await hasSupabaseAuthCookie())) return null;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return { supabase, user: data.user };
  } catch {
    return null;
  }
}

export async function readServerSharedJobs(): Promise<Job[]> {
  if (sharedJobsCache && sharedJobsCache.expiresAt > Date.now()) {
    return sharedJobsCache.jobs;
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return demoJobs;
  try {
    const { data, error } = await supabase
      .from("jobs")
      .select("*")
      .is("owner_id", null)
      .order("created_at", { ascending: true });
    if (error || !data?.length) return sharedJobsCache?.jobs ?? demoJobs;
    const jobs = data.map(rowToJob);
    sharedJobsCache = { jobs, expiresAt: Date.now() + 60_000 };
    return jobs;
  } catch {
    return sharedJobsCache?.jobs ?? demoJobs;
  }
}

export async function readServerSupabaseWorkspace(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<{ workspace: Workspace; sampleJobs: Job[] }> {
  const [profileRes, expRes, leadsRes, jobsRes, appsRes, exportsRes, convRes] = await Promise.all([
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
  };
}
