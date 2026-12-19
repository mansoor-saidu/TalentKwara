import { z } from "zod";
import { emptyProfile, profileSchema, type Profile } from "../schemas";
import { PARSER } from "../ai/prompts";
import { settings, structuredAI, type MediaInput } from "./ai";
export const skillDictionary = ["Canva", "Instagram", "Microsoft Excel", "Customer service", "Content creation", "Stock management", "Copywriting", "Scheduling", "Email management", "Google Workspace", "Microsoft Word", "Zendesk", "Figma", "Typography", "Adobe Photoshop", "React", "TypeScript", "JavaScript", "HTML", "CSS", "Next.js", "Git", "Python", "SQL", "Data analysis", "Sales", "Bookkeeping", "Communication", "Teamwork"];
export function detectSkills(text: string) {
  return skillDictionary.filter(skill => new RegExp(`(^|[^a-z])${skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(text.toLowerCase()));
}
export async function parseProfile(text: string, media?: MediaInput) {
  if (settings().ai !== "local") {
    const result = await structuredAI(z.object({ profile: profileSchema, questions: z.array(z.string()), evidence: z.array(z.object({ field: z.string(), quote: z.string() })) }), PARSER, JSON.stringify({ defaults: emptyProfile, source_text: text.slice(0, 60000) }), media);
    result.profile.confirmed = false; result.profile.isDemo = false;
    return { ...result, mode: settings().ai, rawText: text };
  }
  const profile: Profile = { ...structuredClone(emptyProfile), skills: detectSkills(text), email: text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "", phone: text.match(/(?:\+234|0)[\d\s()-]{9,16}/)?.[0]?.trim() || "" };
  return { profile, questions: ["What name and target role should appear on your CV?", "Which activities have you actually performed using these skills?", "What education or training would you like to include?"], evidence: profile.skills.map(s => ({ field: "skills", quote: s })), rawText: text, mode: "local" };
}
