import {
  emptyProfile,
  type Application,
  type ConversationFlow,
  type ConversationRecord,
  type ConversationTurn,
  type CVExport,
  type Job,
  type Lead,
  type Opportunity,
  type Profile,
} from "../schemas";
import type { Json, Tables } from "./database.types";

const WORK_MODES = ["onsite", "hybrid", "remote"] as const;
const JOB_WORK_MODES = ["onsite", "hybrid", "remote", "unknown"] as const;
const NYSC_VALUES = [
  "unknown",
  "completed",
  "serving",
  "exempt",
  "not_started",
  "not_applicable",
] as const;
const APP_TYPES = [
  "external_form",
  "email",
  "whatsapp",
  "direct_message",
  "walk_in",
  "unknown",
] as const;
const APP_STATUSES = [
  "saved",
  "preparing",
  "applied",
  "interview",
  "offer",
  "archived",
] as const;

function asEvidence(raw: Json): Opportunity["evidence"] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const rec = item as Record<string, Json | undefined>;
    if (typeof rec.field !== "string" || typeof rec.quote !== "string") return [];
    return [
      {
        field: rec.field,
        quote: rec.quote,
        timestamp: typeof rec.timestamp === "string" ? rec.timestamp : null,
      },
    ];
  });
}

export function rowToProfile(
  row: Tables<"profiles"> | null,
  experiences: Tables<"experiences">[],
): Profile {
  if (!row) return structuredClone(emptyProfile);
  const workModes = (row.work_modes || []).filter((m): m is Profile["workModes"][number] =>
    (WORK_MODES as readonly string[]).includes(m),
  );
  const nysc = (NYSC_VALUES as readonly string[]).includes(row.nysc)
    ? (row.nysc as Profile["nysc"])
    : "unknown";

  return {
    name: row.name,
    email: row.email,
    phone: row.phone,
    city: row.city,
    state: row.state,
    country: row.country,
    headline: row.headline,
    summary: row.summary,
    skills: row.skills || [],
    experience: [...experiences]
      .sort((a, b) => a.position - b.position)
      .map((e) => ({
        id: e.entry_id,
        title: e.title,
        organization: e.organization,
        dates: e.dates,
        bullets: e.bullets || [],
      })),
    education: row.education,
    projects: row.projects,
    targetRoles: row.target_roles || [],
    workModes: workModes.length ? workModes : ["onsite", "hybrid", "remote"],
    willingToRelocate: row.willing_to_relocate,
    nysc,
    confirmed: row.confirmed,
    isDemo: row.is_demo,
  };
}

export function rowToJob(row: Tables<"jobs">): Job {
  const workMode = (JOB_WORK_MODES as readonly string[]).includes(row.work_mode)
    ? (row.work_mode as Job["workMode"])
    : "unknown";
  const appType = (APP_TYPES as readonly string[]).includes(row.application_type)
    ? (row.application_type as Job["applicationType"])
    : "unknown";
  const expLevel =
    row.experience_level === "entry" || row.experience_level === "mid"
      ? row.experience_level
      : "any";
  const status =
    row.status === "open" || row.status === "closed" ? row.status : "unknown";
  const reviewStatus =
    row.review_status === "sample" || row.review_status === "source_checked"
      ? row.review_status
      : "candidate_reviewed";

  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    category: row.category,
    workMode,
    eligibleCountries: row.eligible_countries || [],
    requiredSkills: row.required_skills || [],
    preferredSkills: row.preferred_skills || [],
    taskKeywords: row.task_keywords || [],
    experienceLevel: expLevel,
    description: row.description,
    responsibilities: row.responsibilities || [],
    salary: row.salary,
    postedAt: row.posted_at,
    deadline: row.deadline,
    status,
    sourceUrl: row.source_url,
    sourceLabel: row.source_label,
    ...(/^(lever|ashby|remotive)$/i.test(row.source_label.trim()) ? { provider: row.source_label.trim().toLowerCase() as "lever" | "ashby" | "remotive" } : {}),
    lastChecked: row.last_checked,
    applicationType: appType,
    applicationDestination: row.application_destination,
    subjectLine: row.subject_line,
    requiredDocuments: row.required_documents || [],
    instructions: row.instructions,
    isDemo: row.is_demo,
    reviewStatus,
    evidence: asEvidence(row.evidence),
  };
}

export function rowToLead(row: Tables<"leads">): Lead {
  const workMode = (JOB_WORK_MODES as readonly string[]).includes(row.work_mode)
    ? (row.work_mode as Lead["workMode"])
    : "unknown";
  const appType = (APP_TYPES as readonly string[]).includes(row.application_type)
    ? (row.application_type as Lead["applicationType"])
    : "unknown";

  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    workMode,
    eligibleCountries: row.eligible_countries || [],
    description: row.description,
    requiredSkills: row.required_skills || [],
    preferredSkills: row.preferred_skills || [],
    salary: row.salary,
    deadline: row.deadline,
    applicationType: appType,
    applicationDestination: row.application_destination,
    subjectLine: row.subject_line,
    requiredDocuments: row.required_documents || [],
    instructions: row.instructions,
    evidence: asEvidence(row.evidence),
    questions: row.questions || [],
    sourceUrl: row.source_url,
    sourceLabel: row.source_label,
    createdAt: row.created_at,
    rawText: row.raw_text,
    status: row.status === "published" ? "published" : "needs_review",
    warnings: row.warnings || [],
    isDemo: row.is_demo,
    mediaPath: row.media_path,
  };
}

export function rowToApplication(row: Tables<"applications">): Application {
  const status = (APP_STATUSES as readonly string[]).includes(row.status)
    ? (row.status as Application["status"])
    : "saved";
  return {
    jobId: row.job_id,
    status,
    notes: row.notes,
    updatedAt: row.updated_at,
  };
}

export function rowToCvExport(row: Tables<"cv_exports">): CVExport {
  const p =
    row.profile && typeof row.profile === "object" && !Array.isArray(row.profile)
      ? ({ ...emptyProfile, ...(row.profile as unknown as Partial<Profile>) } satisfies Profile)
      : structuredClone(emptyProfile);
  return {
    id: row.id,
    createdAt: row.created_at,
    jobId: row.job_id,
    label: row.label,
    profile: p,
    storagePath: row.storage_path,
  };
}

export function rowToConversation(row: Tables<"conversations">): ConversationRecord {
  const flow: ConversationFlow =
    row.flow === "import" ||
    row.flow === "tailor" ||
    row.flow === "apply" ||
    row.flow === "learn"
      ? row.flow
      : "profile";
  const messages: ConversationTurn[] = Array.isArray(row.messages)
    ? (row.messages as unknown as ConversationTurn[])
    : [];
  const state =
    row.state && typeof row.state === "object" && !Array.isArray(row.state)
      ? (row.state as Record<string, unknown>)
      : {};
  return {
    id: row.id,
    flow,
    jobId: row.job_id,
    messages,
    state,
    status: row.status === "done" ? "done" : "active",
    updatedAt: row.updated_at,
  };
}
