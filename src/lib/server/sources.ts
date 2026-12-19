import https from "node:https";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { AppError } from "./http";
export function isPublicAddress(address: string): boolean {
  const a = address.toLowerCase();
  if (isIP(a) === 6) {
    if (a.startsWith("::ffff:")) return false;
    return /^[23][0-9a-f]{3}:/.test(a) && !a.startsWith("2001:db8:");
  }
  const n = a.split(".").map(Number);
  return n.length === 4 && n.every(x => Number.isInteger(x) && x >= 0 && x <= 255) && n[0] !== 0 && n[0] !== 10 && n[0] !== 127 && n[0] < 224 && !(n[0] === 169 && n[1] === 254) && !(n[0] === 172 && n[1] >= 16 && n[1] <= 31) && !(n[0] === 192 && (n[1] === 168 || n[1] === 0)) && !(n[0] === 100 && n[1] >= 64 && n[1] <= 127) && !(n[0] === 198 && (n[1] === 18 || n[1] === 19));
}
export function cleanSourceUrl(value: string): URL {
  let u: URL; try { u = new URL(value); } catch { throw new AppError("Enter a full https:// source URL."); }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) throw new AppError("Use a public HTTPS URL without credentials or a custom port.");
  if (u.hostname === "localhost" || u.hostname.endsWith(".local") || u.hostname.endsWith(".internal")) throw new AppError("Only public source URLs can be imported.");
  return u;
}
// Resolve and pin the address for each connection, including every redirect.
export async function safeFetchText(value: string, redirects = 0): Promise<{ text: string; url: string }> {
  if (redirects > 3) throw new AppError("This link redirects too many times. Paste the final listing URL.");
  const u = cleanSourceUrl(value);
  const addresses = await lookup(u.hostname, { all: true });
  if (!addresses.length || addresses.some(a => !isPublicAddress(a.address))) throw new AppError("This URL does not point to an allowed public source.");
  const target = addresses[0];
  const result = await new Promise<{ text: string; redirect?: string }>((resolve, reject) => {
    const request = https.get(u, { headers: { "User-Agent": "TalentKwara/0.1 (opportunity source reader)", Accept: "text/html,text/plain,application/json" }, lookup: (_hostname, _options, cb) => cb(null, [{ address: target.address, family: target.family }]) }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode || 0) && res.headers.location) { res.resume(); resolve({ text: "", redirect: new URL(res.headers.location, u).href }); return; }
      if ((res.statusCode || 500) >= 400) { res.resume(); reject(new AppError("The source could not be read. Paste its text or upload a screenshot instead.", 422, "SOURCE_UNAVAILABLE")); return; }
      if (!/text\/|application\/json/i.test(res.headers["content-type"] || "")) { res.resume(); reject(new AppError("This link is not a readable web page. Upload the image or video file instead.", 415)); return; }
      let length = 0; const chunks: Buffer[] = [];
      res.on("data", chunk => { length += chunk.length; if (length > 1_500_000) { request.destroy(); reject(new AppError("The source is too large. Paste only the vacancy details.", 413)); } else chunks.push(chunk); });
      res.on("end", () => resolve({ text: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    request.setTimeout(12000, () => { request.destroy(); reject(new AppError("The source took too long to respond. Paste the text or try again.", 504)); });
    request.on("error", e => reject(e instanceof AppError ? e : new AppError("The source could not be reached. Paste its text to continue.", 422)));
  });
  if (result.redirect) return safeFetchText(result.redirect, redirects + 1);
  return { text: result.text, url: u.href };
}
export function htmlToText(html: string) {
  return html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)").replace(/<\/(p|div|li|h[1-6]|section|article)>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, " ").replace(/\n\s*\n/g, "\n").trim().slice(0, 50000);
}
export function xPostId(url: URL) { return /(^|\.)(x\.com|twitter\.com)$/.test(url.hostname) ? url.pathname.match(/\/status\/(\d+)/)?.[1] : undefined; }
export async function fetchXPost(postId: string) {
  if (!process.env.X_BEARER_TOKEN) throw new AppError("X imports need a server-side X API token. Paste the post text or upload its flyer to continue now.", 503, "X_NOT_CONFIGURED");
  const params = new URLSearchParams({ "tweet.fields": "created_at,entities,attachments,author_id,note_tweet", expansions: "author_id,attachments.media_keys,referenced_tweets.id", "media.fields": "url,preview_image_url,type,variants", "user.fields": "username" });
  const res = await fetch(`https://api.x.com/2/tweets/${postId}?${params}`, { headers: { Authorization: `Bearer ${process.env.X_BEARER_TOKEN}` }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new AppError(`X could not return this post (${res.status}). Paste its text instead.`, 422, "SOURCE_UNAVAILABLE");
  const json = await res.json();
  if (!json.data?.text) throw new AppError("This post is unavailable or private. Paste a source you have access to.", 422);
  const d = json.data;
  const urls = (d.entities?.urls || []).map((u: { expanded_url: string }) => u.expanded_url);
  return { text: `${d.note_tweet?.text || d.text}\n${urls.join("\n")}\nPublished: ${d.created_at || "unknown"}`, media: json.includes?.media || [] };
}
