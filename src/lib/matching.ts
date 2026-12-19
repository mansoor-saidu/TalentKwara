import { translateKwaraSkill } from "./kwara/skills";
import type { Job, Profile } from "./schemas";
const aliases: Record<string, string> = { "excel": "microsoft excel", "ms excel": "microsoft excel", "customer support": "customer service", "customer care": "customer service", "ig": "instagram", "react.js": "react", "reactjs": "react", "nextjs": "next.js", "inventory management": "stock management" };
export function canonical(value: string) { const s = translateKwaraSkill(value).toLowerCase().trim().replace(/\s+/g, " "); return aliases[s] || s; }
export type Match = { job: Job; score: number; label: string; eligibility: "eligible" | "ineligible" | "needs_clarification"; eligibilityReason: string; matched: string[]; missing: string[]; why: string[]; tip: string; evidenceCoverage: number; breakdown: { label: string; earned: number; possible: number }[] };
export function matchJob(p: Profile, job: Job, now = new Date()): Match {
  const skills = new Set(p.confirmed ? p.skills.map(canonical) : []);
  const matched = job.requiredSkills.filter(s => skills.has(canonical(s)));
  const missing = job.requiredSkills.filter(s => !skills.has(canonical(s)));
  let eligibility: Match["eligibility"] = "eligible", eligibilityReason = "Location and work preference align.";
  if (job.status === "closed" || (job.deadline && new Date(`${job.deadline}T23:59:59Z`).getTime() < now.getTime())) { eligibility = "ineligible"; eligibilityReason = "This listing is closed or its deadline has passed."; }
  else if (job.workMode === "remote" && p.country && job.eligibleCountries.length && !job.eligibleCountries.some(c => canonical(c) === canonical(p.country) || /^(worldwide|global|any)$/i.test(c))) { eligibility = "ineligible"; eligibilityReason = `This remote role is restricted to ${job.eligibleCountries.join(", ")}.`; }
  else if (job.workMode !== "unknown" && !p.workModes.includes(job.workMode)) { eligibility = "ineligible"; eligibilityReason = "This work arrangement is outside your selected preferences."; }
  else if ((job.workMode === "onsite" || job.workMode === "hybrid") && p.city && !p.willingToRelocate && !job.location.toLowerCase().includes(p.city.toLowerCase())) { eligibility = "needs_clarification"; eligibilityReason = `Check whether travel to ${job.location} works for you.`; }
  else if (!p.city || !p.country || job.workMode === "unknown" || (job.workMode === "remote" && !job.eligibleCountries.length) || job.status === "unknown") { eligibility = "needs_clarification"; eligibilityReason = "Location, applicant eligibility, or listing availability still needs checking."; }
  if (eligibility !== "ineligible" && !job.requiredSkills.length) { eligibility = "needs_clarification"; eligibilityReason = "This listing does not have enough explicit skill requirements to calculate a useful fit score."; }
  const tasks = p.confirmed ? p.experience.flatMap(e => e.bullets).join(" ").concat(" ", p.projects).toLowerCase() : "";
  const taskMatches = job.taskKeywords.filter(t => tasks.includes(t.toLowerCase()));
  const preferred = job.preferredSkills.filter(s => skills.has(canonical(s)));
  const hasExperience = p.confirmed && !!(p.experience.length || p.projects);
  const breakdown = [
    { label: "Required skills", earned: job.requiredSkills.length ? 60 * matched.length / job.requiredSkills.length : 0, possible: job.requiredSkills.length ? 60 : 0 },
    { label: "Relevant tasks", earned: job.taskKeywords.length ? 25 * taskMatches.length / job.taskKeywords.length : 0, possible: job.taskKeywords.length ? 25 : 0 },
    { label: "Preferred skills", earned: job.preferredSkills.length ? 10 * preferred.length / job.preferredSkills.length : 0, possible: job.preferredSkills.length ? 10 : 0 },
    { label: "Practical experience", earned: hasExperience ? 5 : 0, possible: 5 },
  ];
  const total = breakdown.reduce((n, b) => n + b.possible, 0);
  const score = p.confirmed && job.requiredSkills.length ? Math.round(breakdown.reduce((n, b) => n + b.earned, 0) / total * 100) : 0;
  const why = matched.map(s => `Your confirmed ${s} skill matches a listed requirement.`);
  if (taskMatches.length) why.push(`Your experience includes relevant tasks: ${taskMatches.join(", ")}.`);
  if (!why.length) why.push(p.confirmed ? "Your profile does not yet show evidence of the core skills for this role." : "Confirm your profile to calculate an evidence-based match.");
  return { job, score, label: !p.confirmed ? "Profile needed" : score >= 80 ? "Strong match" : score >= 60 ? "Stretch match" : "Explore carefully", eligibility, eligibilityReason, matched, missing, why, tip: matched.length ? `Bring your confirmed ${matched.slice(0, 2).join(" and ")} skills near the top of your CV. Add a specific example only if you have done the work.` : "Add relevant experience or a real project before tailoring your CV to this role.", evidenceCoverage: Math.round(matched.length / Math.max(1, job.requiredSkills.length) * 100), breakdown: breakdown.map(b => ({ ...b, earned: Math.round(b.earned) })) };
}
export function rankJobs(p: Profile, jobs: Job[]) { const order = { eligible: 0, needs_clarification: 1, ineligible: 2 }; return jobs.map(j => matchJob(p, j)).sort((a, b) => order[a.eligibility] - order[b.eligibility] || b.score - a.score || a.job.id.localeCompare(b.job.id)); }
