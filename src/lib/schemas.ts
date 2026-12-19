import { z } from "zod";

export const experienceSchema = z.object({
  id: z.string(), title: z.string().max(160), organization: z.string().max(180),
  dates: z.string().max(100), bullets: z.array(z.string().max(1500)).max(20),
});
export const profileSchema = z.object({
  name: z.string().max(160), email: z.string().max(180), phone: z.string().max(60),
  city: z.string().max(100), state: z.string().max(100), country: z.string().max(100),
  headline: z.string().max(180), summary: z.string().max(2500),
  skills: z.array(z.string().max(100)).max(80),
  experience: z.array(experienceSchema).max(30), education: z.string().max(4000),
  projects: z.string().max(6000), targetRoles: z.array(z.string().max(120)).max(10),
  workModes: z.array(z.enum(["onsite", "hybrid", "remote"])),
  willingToRelocate: z.boolean(),
  nysc: z.enum(["unknown", "completed", "serving", "exempt", "not_started", "not_applicable"]),
  confirmed: z.boolean(), isDemo: z.boolean(),
});
export type Profile = z.infer<typeof profileSchema>;
export const emptyProfile: Profile = {
  name: "", email: "", phone: "", city: "", state: "Kwara", country: "Nigeria", headline: "", summary: "",
  skills: [], experience: [], education: "", projects: "", targetRoles: [],
  workModes: ["onsite", "hybrid", "remote"], willingToRelocate: false, nysc: "unknown", confirmed: false, isDemo: false,
};
export const evidenceSchema = z.object({
  field: z.string(), quote: z.string(), timestamp: z.string().nullable(),
});
export const opportunitySchema = z.object({
  title: z.string().max(200), company: z.string().max(200), location: z.string().max(200),
  workMode: z.enum(["onsite", "hybrid", "remote", "unknown"]),
  eligibleCountries: z.array(z.string().max(100)).max(30),
  description: z.string().max(15000), requiredSkills: z.array(z.string().max(100)).max(60),
  preferredSkills: z.array(z.string().max(100)).max(30),
  salary: z.string().max(300), deadline: z.string().nullable(),
  applicationType: z.enum(["external_form", "email", "whatsapp", "direct_message", "walk_in", "unknown"]),
  applicationDestination: z.string().nullable(), subjectLine: z.string().nullable(),
  requiredDocuments: z.array(z.string().max(200)).max(20),
  instructions: z.string().max(4000), evidence: z.array(evidenceSchema).max(80),
  questions: z.array(z.string().max(300)).max(10),
});
export type Opportunity = z.infer<typeof opportunitySchema>;
export type Job = {
  provider?: "lever" | "ashby" | "remotive";
  id: string; title: string; company: string; location: string;
  category: string; workMode: "onsite" | "hybrid" | "remote" | "unknown";
  eligibleCountries: string[]; requiredSkills: string[]; preferredSkills: string[];
  taskKeywords: string[]; experienceLevel: "entry" | "mid" | "any";
  description: string; responsibilities: string[]; salary: string;
  postedAt: string; deadline: string | null; status: "open" | "closed" | "unknown";
  sourceUrl: string | null; sourceLabel: string; lastChecked: string | null;
  applicationType: Opportunity["applicationType"]; applicationDestination: string | null;
  subjectLine: string | null; requiredDocuments: string[]; instructions: string;
  isDemo: boolean; reviewStatus: "sample" | "candidate_reviewed" | "source_checked";
  evidence: Opportunity["evidence"];
};
export type Lead = Opportunity & {
  id: string; sourceUrl: string | null; sourceLabel: string; createdAt: string;
  rawText: string; status: "needs_review" | "published"; warnings: string[];
  isDemo?: boolean; mediaPath?: string | null;
};
export const applicationSchema = z.object({
  jobId: z.string().max(150), status: z.enum(["saved", "preparing", "applied", "interview", "offer", "archived"]),
  notes: z.string().max(5000).default(""), updatedAt: z.string().optional(),
});
export type Application = z.infer<typeof applicationSchema>;
export type CVExport = {
  id: string; createdAt: string; jobId: string | null; label: string;
  profile: Profile; storagePath?: string | null;
};
export const conversationFlowSchema = z.enum(["profile", "import", "tailor", "apply", "learn"]);
export type ConversationFlow = z.infer<typeof conversationFlowSchema>;
export type ConversationTurn = {
  id: string;
  speaker: "desk" | "you";
  text: string;
  note?: string;
  at: string;
};
export type ConversationRecord = {
  id: string;
  flow: ConversationFlow;
  jobId: string | null;
  messages: ConversationTurn[];
  state: Record<string, unknown>;
  status: "active" | "done";
  updatedAt: string;
};
export type Workspace = {
  stats?: import("./impact/stats").WorkspaceStats;
  profile: Profile; applications: Application[]; leads: Lead[]; jobs: Job[];
  cvExports?: CVExport[]; conversations?: ConversationRecord[];
};
export type Settings = {
  ai: "gemini" | "openai" | "local"; search: boolean; x: boolean; video: boolean;
  backend?: "supabase" | "local";
};
export function readiness(p: Profile) {
  const checks = [!!p.name, !!(p.email || p.phone), !!p.city, p.skills.length > 0, !!(p.experience.length || p.projects), !!p.education, p.targetRoles.length > 0, p.confirmed];
  return Math.round(checks.filter(Boolean).length / checks.length * 100);
}
