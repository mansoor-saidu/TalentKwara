import type { Job, Profile } from "./schemas";
import { canonical } from "./matching";
export function tailorProfile(profile: Profile, job?: Job): Profile {
  if (!job) return structuredClone(profile);
  const keywords = new Set([...job.requiredSkills, ...job.preferredSkills].map(canonical));
  const relevance = (s: string) => [...keywords].filter(k => s.toLowerCase().includes(k)).length;
  return { ...profile, skills: [...profile.skills].sort((a, b) => Number(keywords.has(canonical(b))) - Number(keywords.has(canonical(a)))), experience: profile.experience.map(e => ({ ...e, bullets: [...e.bullets].sort((a, b) => relevance(b) - relevance(a)) })) };
}
export function applicationMessage(p: Profile, job: Job) {
  const overlap = p.skills.filter(s => [...job.requiredSkills, ...job.preferredSkills].some(r => canonical(r) === canonical(s)));
  return `Dear Hiring Team,\n\nI am applying for the ${job.title} position at ${job.company}.${overlap.length ? ` My relevant skills include ${overlap.slice(0, 4).join(", ")}.` : " Please find my CV for your consideration."}${p.summary ? `\n\n${p.summary}` : ""}\n\nI would welcome the opportunity to discuss how my experience aligns with the role.\n\nKind regards,\n${p.name || "[Your name]"}${p.email ? `\n${p.email}` : ""}`;
}
