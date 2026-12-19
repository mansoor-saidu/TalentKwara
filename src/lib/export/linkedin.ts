import type { Profile } from "../schemas";
export function generateLinkedInProfile(p: Profile): string {
  const sections: string[] = [`NAME\n${p.name}`];
  if (p.headline || p.targetRoles.length) sections.push(`HEADLINE\n${p.headline || p.targetRoles.join(", ")}`);
  if (p.summary) sections.push(`ABOUT\n${p.summary}`);
  if (p.experience.length) sections.push(`EXPERIENCE\n${p.experience.map(e => [e.title, e.organization, e.dates, ...e.bullets.map(b => `• ${b}`)].filter(Boolean).join("\n")).join("\n\n")}`);
  if (p.education) sections.push(`EDUCATION\n${p.education}`);
  if (p.skills.length) sections.push(`SKILLS\n${p.skills.join(", ")}`);
  return sections.join("\n\n");
}
