export type SharedJobDraft = { title: string; text: string; url: string };
export function parseSharedJob(input: { title?: unknown; text?: unknown; url?: unknown }): SharedJobDraft {
  const string = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const title = string(input.title, 200);
  const text = string(input.text, 50000);
  const candidate = string(input.url, 2000) || text.match(/https:\/\/[^\s<>"']+/)?.[0]?.replace(/[),.;]+$/, "") || "";
  let url = "";
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const privateHost = host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.startsWith("[") || /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) || /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password && !privateHost && (!parsed.port || parsed.port === "443")) {
      parsed.hash = "";
      for (const key of [...parsed.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/i.test(key)) parsed.searchParams.delete(key);
      url = parsed.href;
    }
  } catch { /* Text-only shares are valid. Fetch validation remains in the importer. */ }
  return { title, text, url };
}

export function resolveShareDestination(draft: SharedJobDraft, to?: unknown): string {
  const hasDraft = Boolean(draft.url || draft.text);
  if (to === "bookmarks") return hasDraft ? "/app?shared=1" : "/app#import";
  return hasDraft ? "/post-job?shared=1" : "/post-job";
}
