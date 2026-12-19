import { z } from "zod";
import type { Job } from "./schemas";

export const careerTargetSchema = z.object({
  role: z.string().trim().min(2).max(200),
  skills: z.array(z.string().trim().min(1).max(100)).min(1).max(60),
});
export type CareerTarget = z.infer<typeof careerTargetSchema>;

// A candidate-entered target is a tailoring brief, never a published vacancy.
export function careerTargetJob(target: CareerTarget): Job {
  return {
    id: "__target", title: target.role, company: "Your target role", location: "", category: "",
    workMode: "unknown", eligibleCountries: [], requiredSkills: target.skills, preferredSkills: [],
    taskKeywords: [], experienceLevel: "any", description: "Requirements supplied by you for CV tailoring.",
    responsibilities: [], salary: "", postedAt: "", deadline: null, status: "unknown", sourceUrl: null,
    sourceLabel: "Your tailoring brief", lastChecked: null, applicationType: "unknown", applicationDestination: null,
    subjectLine: null, requiredDocuments: [], instructions: "", isDemo: false,
    reviewStatus: "candidate_reviewed", evidence: [],
  };
}
