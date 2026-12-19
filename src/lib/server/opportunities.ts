import { z } from "zod";
import { opportunitySchema, type Opportunity, type Job, type Lead } from "../schemas";
import { detectSkills } from "./profile";
import { settings, structuredAI, type MediaInput } from "./ai";
import { EXTRACTOR } from "../ai/prompts";
export function localOpportunity(text: string): Opportunity {
  const lines = text.split("\n").map(x => x.trim()).filter(Boolean);
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || null;
  const url = text.match(/https:\/\/[^\s<>"']+/)?.[0]?.replace(/[.,;)]+$/, "") || null;
  const company = text.match(/(?:company|employer|organisation|organization)\s*:\s*([^\n]+)/i)?.[1] || "Employer not stated";
  const title = text.match(/(?:role|job title|position)\s*:\s*([^\n]+)/i)?.[1] || lines[0]?.slice(0, 180) || "Opportunity to review";
  const location = text.match(/(?:location|based in)\s*:\s*([^\n]+)/i)?.[1] || "Location not stated";
  const deadline = text.match(/(?:deadline|closing date)\s*:\s*(\d{4}-\d{2}-\d{2})/i)?.[1] || null;
  return { title, company, location, workMode: /\bhybrid\b/i.test(text) ? "hybrid" : /\bremote\b/i.test(text) ? "remote" : /\bon[- ]?site\b/i.test(text) ? "onsite" : "unknown", eligibleCountries: [], description: text.slice(0, 15000), requiredSkills: detectSkills(text), preferredSkills: [], salary: text.match(/(?:salary|pay)\s*:\s*([^\n]+)/i)?.[1] || "Not stated", deadline, applicationType: email ? "email" : url ? "external_form" : "unknown", applicationDestination: email || url, subjectLine: text.match(/(?:subject|subject line)\s*:\s*([^\n]+)/i)?.[1] || null, requiredDocuments: /\bcv\b|resume/i.test(text) ? ["CV"] : [], instructions: text.match(/(?:how to apply|apply)\s*:\s*([^\n]+)/i)?.[1] || "Review the original source for complete application instructions.", evidence: [{ field: "description", quote: text.slice(0, 1500), timestamp: null }], questions: ["Confirm the job title, employer, location and application method against the original source.", "Is this opportunity still open, and who is eligible to apply?"] };
}
export async function extractOpportunities(text: string, media?: MediaInput) {
  if (settings().ai === "local" && !media) {
    if (!/(?:\b(hiring|vacancy|recruitment|apply|send your cv|we are looking)\b|\b(job title|position|role)\s*:)/i.test(text)) return { opportunities: [], mode: "local", warnings: ["No explicit recruitment announcement was detected."] };
    return { opportunities: [localOpportunity(text)], mode: "local", warnings: ["Basic text extraction only. Skills may be mentioned rather than required. Review every field before adding this opportunity."] };
  }
  const response = await structuredAI(z.object({ opportunities: z.array(opportunitySchema).max(10), warnings: z.array(z.string()) }), EXTRACTOR, JSON.stringify({ source_text: text.slice(0, 50000), retrieved_at: new Date().toISOString() }), media);
  const warnings = [...response.warnings];
  // Text-only destinations must occur in the retrieved evidence, never in model knowledge.
  if (!media) for (const item of response.opportunities) {
    if (item.applicationDestination && !text.toLowerCase().includes(item.applicationDestination.toLowerCase())) { item.applicationDestination = null; item.applicationType = "unknown"; item.questions.push("The proposed application destination was not found in the source and was removed."); }
  }
  if (media) warnings.push("Image and video details require a manual check, especially email addresses, dates and URLs.");
  return { ...response, warnings, mode: settings().ai };
}
export function leadToJob(lead: Lead): Job {
  return { id: `import-${lead.id}`, title: lead.title, company: lead.company, location: lead.location, workMode: lead.workMode, eligibleCountries: lead.eligibleCountries, requiredSkills: lead.requiredSkills, preferredSkills: lead.preferredSkills, taskKeywords: [], experienceLevel: "any", description: lead.description, responsibilities: [], category: "Imported", salary: lead.salary || "Not stated", postedAt: lead.createdAt.slice(0, 10), deadline: lead.deadline, status: "unknown", sourceUrl: lead.sourceUrl, sourceLabel: lead.sourceLabel, lastChecked: null, applicationType: lead.applicationType, applicationDestination: lead.applicationDestination, subjectLine: lead.subjectLine, requiredDocuments: lead.requiredDocuments, instructions: lead.instructions, isDemo: lead.isDemo || false, reviewStatus: "candidate_reviewed", evidence: lead.evidence };
}
