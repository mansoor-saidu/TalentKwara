import type { Job, Profile } from "../schemas";
import { canonical } from "../matching";
export function generateCoverLetter(p: Profile, job: Job): string {
  const overlap = p.skills.filter(s => [...job.requiredSkills, ...job.preferredSkills].some(r => canonical(r) === canonical(s)));
  const facts = overlap.length ? `My confirmed skills include ${overlap.slice(0, 3).join(", ")}.` : "I would appreciate the opportunity to discuss my experience in relation to this role.";
  const activity = p.experience.flatMap(e => e.bullets.map(b => ({ title: e.title, bullet: b }))).find(e => e.bullet.trim());
  const bullet = activity?.bullet.replace(/^[•\s]+/, "").replace(/[.]$/, "").replace(/^I\s+/i, "");
  const describedActivity = bullet ? `${bullet[0].toLowerCase()}${bullet.slice(1)}` : "";
  return [`Dear Hiring Team,`, `I am writing to apply for the ${job.title} position at ${job.company}. ${facts}`, activity ? `In my experience as ${activity.title}, I ${describedActivity}.` : "", `Thank you for considering my application. I would welcome the chance to discuss how I could contribute.`, `Sincerely,\n${p.name}`].filter(Boolean).join("\n\n");
}
