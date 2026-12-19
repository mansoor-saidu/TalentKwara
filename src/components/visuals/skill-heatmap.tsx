import { canonical } from "@/lib/matching";
import type { Job, Profile } from "@/lib/schemas";
export function SkillHeatmap({ profile, job }: { profile: Profile; job: Job }) {
  const skills = [...new Set([...job.requiredSkills, ...job.preferredSkills])];
  const confirmed = new Set(profile.confirmed ? profile.skills.map(canonical) : []);
  return <div className="skill-heatmap"><h3>Skill evidence</h3><div className="heatmap-grid">{skills.map(skill => { const evidenced = confirmed.has(canonical(skill)); const required = job.requiredSkills.some(s => canonical(s) === canonical(skill)); return <span key={skill} className={`skill-cell ${evidenced ? "has" : "missing"}`} title={`${required ? "Required" : "Preferred"}: ${evidenced ? "evidenced in confirmed profile" : "not evidenced in confirmed profile"}`}>{skill}<small>{required ? "Required" : "Preferred"} · {evidenced ? "evidenced" : "not evidenced"}</small></span>; })}</div></div>;
}
