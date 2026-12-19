// Translate only phrases that describe an activity directly. Do not infer proficiency.
export const KWARA_SKILL_ALIASES: Record<string, string> = {
  "canva design": "Canva",
  "instagram post": "Content creation",
  "customer talk": "Customer service",
  "stock counting": "Stock management",
  "market selling": "Sales",
  "shop sales": "Sales",
  "family shop": "Retail experience",
};
export function translateKwaraSkill(skill: string): string {
  return KWARA_SKILL_ALIASES[skill.trim().toLowerCase()] || skill.trim();
}
export function extractKwaraSkills(text: string): string[] {
  const lower = text.toLowerCase();
  return [...new Set(Object.entries(KWARA_SKILL_ALIASES).filter(([phrase]) => new RegExp(`(^|[^a-z])${phrase}([^a-z]|$)`).test(lower)).map(([, skill]) => skill))];
}
