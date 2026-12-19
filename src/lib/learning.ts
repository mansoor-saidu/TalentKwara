import { canonical } from "./matching";
import type { Job, Profile } from "./schemas";

export type LearningPlatform = "YouTube" | "Udemy";
export type LearningResource = { id: string; platform: LearningPlatform; title: string; url: string; snippet: string; reason: string };
export type LearningResponse = {
  skill: string; resources: LearningResource[];
  shortcuts: { platform: LearningPlatform; url: string }[];
  mode: "ai_ranked" | "search_results" | "shortcuts";
  notices: string[]; searchedAt: string | null;
};
export function learningSkills(profile: Profile, job: Job) {
  const owned = new Set(profile.confirmed ? profile.skills.map(canonical) : []);
  const all = [...job.requiredSkills, ...job.preferredSkills].filter(s => s.trim());
  const unique = all.filter((s, i) => all.findIndex(v => canonical(v) === canonical(s)) === i);
  return [...unique.filter(s => !owned.has(canonical(s))), ...unique.filter(s => owned.has(canonical(s)))];
}
export function learningShortcuts(skill: string): LearningResponse["shortcuts"] {
  return [
    { platform: "YouTube", url: `https://www.youtube.com/results?${new URLSearchParams({ search_query: `${skill} beginner tutorial practical project` })}` },
    { platform: "Udemy", url: `https://www.udemy.com/courses/search/?${new URLSearchParams({ q: skill })}` },
  ];
}
export function learningResourceUrl(value: string): { url: string; platform: LearningPlatform } | null {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    const host = u.hostname.toLowerCase();
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host) && u.pathname === "/watch" && /^[\w-]{11}$/.test(u.searchParams.get("v") || "")) {
      return { url: `https://www.youtube.com/watch?v=${u.searchParams.get("v")}`, platform: "YouTube" };
    }
    if (host === "youtu.be" && /^\/[\w-]{11}\/?$/.test(u.pathname)) return { url: `https://www.youtube.com/watch?v=${u.pathname.split("/")[1]}`, platform: "YouTube" };
    if (["udemy.com", "www.udemy.com"].includes(host) && /^\/course\/[^/]+\/?$/.test(u.pathname)) return { url: `https://www.udemy.com${u.pathname.replace(/\/$/, "")}/`, platform: "Udemy" };
    return null;
  } catch { return null; }
}
