import { z } from "zod";
import type { Job } from "@/lib/schemas";
import type { JobFeedStatus, JobProvider } from "@/lib/job-sources";
import { detectSkills } from "./profile";
import { htmlToText } from "./sources";

const text = z.string().catch("");
const url = z.string().url().refine(value => value.startsWith("https://"));
const optionalUrl = z.string().catch("");
const leverSchema = z.object({ id: text, text, hostedUrl: url, applyUrl: optionalUrl, categories: z.object({ location: text, allLocations: z.array(z.string()).optional(), department: text }).partial().optional(), country: text.optional(), workplaceType: text.optional(), createdAt: z.number().optional(), descriptionPlain: text.optional(), openingPlain: text.optional(), descriptionBodyPlain: text.optional(), lists: z.array(z.object({ text, content: text })).optional(), salaryRange: z.object({ min: z.number().optional(), max: z.number().optional(), currency: text, interval: text }).optional() });
const ashbySchema = z.object({ id: text, title: text, jobUrl: url, applyUrl: optionalUrl, isListed: z.boolean().optional(), location: text, secondaryLocations: z.array(z.object({ location: text })).optional(), workplaceType: text.optional(), publishedAt: text.optional(), descriptionPlain: text.optional(), descriptionHtml: text.optional(), department: text.optional(), address: z.object({ postalAddress: z.object({ addressCountry: text }).partial().optional() }).optional(), compensation: z.object({ scrapeableCompensationSalarySummary: text.nullable().optional(), compensationTierSummary: text.nullable().optional(), summaryComponents: z.array(z.object({ compensationType: text, minValue: z.number().nullable().optional(), maxValue: z.number().nullable().optional(), currencyCode: text.nullable().optional(), interval: text.optional() })).optional() }).optional() });
const remotiveSchema = z.object({ id: z.number(), title: text, company_name: text, url, candidate_required_location: text, salary: text.optional(), description: text, category: text.optional(), tags: z.array(z.string()).optional(), publication_date: text.optional() });

// A remote flag does not establish country eligibility. Use the provider's hiring zone.
export function nigeriaEligible(location: string, country = ""): boolean {
  if (/\b(except|excluding|not available|not eligible)\b/i.test(location)) return false;
  if (/\b(nigeria|ng)\b/i.test(country) || /\bnigeria\b/i.test(location)) return true;
  return /^(worldwide|anywhere|global|remote worldwide|remote,? worldwide|africa|western africa|west africa|emea|remote - emea|remote,? africa)$/i.test(location.trim());
}
function locationMode(value = ""): Job["workMode"] { const mode = value.toLowerCase(); return mode === "remote" ? "remote" : mode === "hybrid" ? "hybrid" : ["onsite", "on-site", "on site"].includes(mode) ? "onsite" : "unknown"; }
function publicUrl(value: string, fallback: string) { try { const parsed = new URL(value); return parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed.href : fallback; } catch { return fallback; } }
function range(min: number | undefined | null, max: number | undefined | null, currency: string, interval = "") {
  if (min == null && max == null) return "";
  return `${currency} ${min == null ? "Up to " : min.toLocaleString("en-NG")}${min != null && max != null && min !== max ? `–${max.toLocaleString("en-NG")}` : min == null ? max!.toLocaleString("en-NG") : ""}${interval ? ` (${interval})` : ""}`;
}
function base(provider: JobProvider, id: string, title: string, company: string, source: string, checkedAt: string): Job {
  return { id: `${provider}:${id}`, title, company, location: "", category: "", workMode: "unknown", eligibleCountries: ["Nigeria"], requiredSkills: [], preferredSkills: [], taskKeywords: [], experienceLevel: "any", description: "", responsibilities: [], salary: "", postedAt: "", deadline: null, status: "open", sourceUrl: source, sourceLabel: provider === "lever" ? "Lever" : provider === "ashby" ? "Ashby" : "Remotive", lastChecked: checkedAt, applicationType: "external_form", applicationDestination: source, subjectLine: null, requiredDocuments: [], instructions: "Confirm location and eligibility in the original listing before applying.", isDemo: false, reviewStatus: "source_checked", evidence: [], provider };
}
export function normalizeLever(input: unknown, company: string, checkedAt: string): Job | null {
  const parsed = leverSchema.safeParse(input); if (!parsed.success) return null; const d = parsed.data;
  const locations = [d.categories?.location || "", ...(d.categories?.allLocations || [])];
  const location = locations.find(item => nigeriaEligible(item, d.country));
  if (!d.id || !d.text || !location) return null;
  const description = [d.openingPlain, d.descriptionPlain, d.descriptionBodyPlain, ...(d.lists || []).map(item => `${item.text}\n${htmlToText(item.content)}`)].filter(Boolean).join("\n\n");
  if (/not an active job opening|not a(n? )?(current|active) vacancy/i.test(description)) return null;
  return { ...base("lever", d.id, d.text, company, d.hostedUrl, checkedAt), location, description: description.slice(0, 15000), preferredSkills: detectSkills(description), category: d.categories?.department || "", workMode: locationMode(d.workplaceType), postedAt: d.createdAt && Number.isFinite(new Date(d.createdAt).getTime()) ? new Date(d.createdAt).toISOString() : "", salary: d.salaryRange ? range(d.salaryRange.min, d.salaryRange.max, d.salaryRange.currency, d.salaryRange.interval) : "", applicationDestination: publicUrl(d.applyUrl, d.hostedUrl) };
}
export function normalizeAshby(input: unknown, company: string, checkedAt: string): Job | null {
  const parsed = ashbySchema.safeParse(input); if (!parsed.success) return null; const d = parsed.data;
  if (d.isListed === false || !d.id || !d.title) return null;
  const locations = [d.location, ...(d.secondaryLocations || []).map(item => item.location)];
  const location = locations.find(item => nigeriaEligible(item, d.address?.postalAddress?.addressCountry));
  if (!location) return null;
  const pay = d.compensation; const component = pay?.summaryComponents?.find(item => item.compensationType === "Salary");
  const salary = pay?.scrapeableCompensationSalarySummary || (component ? range(component.minValue, component.maxValue, component.currencyCode || "", component.interval) : "") || pay?.compensationTierSummary || "";
  return { ...base("ashby", d.id, d.title, company, d.jobUrl, checkedAt), location, description: (d.descriptionPlain || htmlToText(d.descriptionHtml || "")).slice(0, 15000), preferredSkills: detectSkills(d.descriptionPlain || htmlToText(d.descriptionHtml || "")), workMode: locationMode(d.workplaceType), category: d.department || "", postedAt: d.publishedAt || "", salary, applicationDestination: publicUrl(d.applyUrl, d.jobUrl) };
}
export function normalizeRemotive(input: unknown, checkedAt: string): Job | null {
  const parsed = remotiveSchema.safeParse(input); if (!parsed.success) return null; const d = parsed.data;
  if (!d.title || !nigeriaEligible(d.candidate_required_location) || new URL(d.url).hostname !== "remotive.com") return null;
  // Remotive requires the original Remotive URL and visible attribution, with no signup wall.
  return { ...base("remotive", String(d.id), d.title, d.company_name, d.url, checkedAt), location: d.candidate_required_location, description: htmlToText(d.description), workMode: "remote", category: d.category || "", preferredSkills: (d.tags || []).slice(0, 30), salary: d.salary || "", postedAt: d.publication_date || "" };
}

type Board = { slug: string; company: string };
function boards(value: string | undefined, defaults: Board[]): Board[] {
  if (value === undefined) return defaults;
  return value.split(",").map(item => { const [slug, company] = item.trim().split(":"); return { slug, company: company || slug }; }).filter(item => /^[a-zA-Z0-9_-]+$/.test(item.slug)).slice(0, 8);
}
async function fetchJson(endpoint: string): Promise<unknown> {
  const res = await fetch(endpoint, { headers: { Accept: "application/json", "User-Agent": "TalentKwara/1.0 (public job directory)" }, signal: AbortSignal.timeout(10000), next: { revalidate: 21600 } });
  if (!res.ok) throw new Error(`Feed returned ${res.status}`);
  const raw = await res.text(); if (raw.length > 12000000) throw new Error("Feed too large"); return JSON.parse(raw);
}
async function providerFeed(provider: JobProvider): Promise<{ jobs: Job[]; status: JobFeedStatus }> {
  const checkedAt = new Date().toISOString();
  const configs = provider === "lever" ? boards(process.env.LEVER_JOB_BOARDS, [{ slug: "aleph", company: "Aleph" }, { slug: "caliza-financial-technologies", company: "Caliza" }]) : boards(process.env.ASHBY_JOB_BOARDS, [{ slug: "farel", company: "Farel" }, { slug: "m-kopa", company: "M-KOPA" }]);
  const tasks = provider === "remotive" ? [async () => {
    const payload = await fetchJson("https://remotive.com/api/remote-jobs");
    const rows = z.object({ jobs: z.array(z.unknown()) }).parse(payload).jobs;
    return rows.map(item => normalizeRemotive(item, checkedAt)).filter((job): job is Job => job !== null);
  }] : configs.map(board => async () => {
    const endpoint = provider === "lever" ? `https://api.lever.co/v0/postings/${encodeURIComponent(board.slug)}?mode=json` : `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board.slug)}?includeCompensation=true`;
    const payload = await fetchJson(endpoint);
    const rows = provider === "lever" ? z.array(z.unknown()).parse(payload) : z.object({ jobs: z.array(z.unknown()) }).parse(payload).jobs;
    return rows.map(item => provider === "lever" ? normalizeLever(item, board.company, checkedAt) : normalizeAshby(item, board.company, checkedAt)).filter((job): job is Job => job !== null);
  });
  const results = await Promise.allSettled(tasks.map(task => task()));
  const good = results.filter((result): result is PromiseFulfilledResult<Job[]> => result.status === "fulfilled");
  const jobs = good.flatMap(result => result.value);
  return { jobs, status: { provider, state: !good.length ? "unavailable" : good.length === results.length ? "available" : "partial", count: jobs.length, checkedAt: good.length ? checkedAt : null } };
}
let cached: { jobs: Job[]; sources: JobFeedStatus[]; expires: number } | null = null;
let inflight: Promise<{ jobs: Job[]; sources: JobFeedStatus[] }> | null = null;
export async function readLiveJobFeeds(): Promise<{ jobs: Job[]; sources: JobFeedStatus[] }> {
  if (cached && cached.expires > Date.now()) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    const feeds = await Promise.all((["lever", "ashby", "remotive"] as const).map(providerFeed));
    const jobs = [...new Map(feeds.flatMap(feed => feed.jobs).map(job => [job.sourceUrl, job])).values()];
    const sources = feeds.map(feed => feed.status);
    cached = { jobs, sources, expires: Date.now() + 21600000 };
    return { jobs, sources };
  })();
  try { return await inflight; } finally { inflight = null; }
}
