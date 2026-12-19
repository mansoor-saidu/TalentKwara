import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders, EdgeError, errorResponse, jsonResponse } from "../_shared/cors.ts";
import {
  callStructuredAI,
  edgeSettings,
  EXTRACTOR_PROMPT,
  localOpportunityFromText,
  type MediaInput,
  requireCaller,
  SHARED_PROMPT,
} from "../_shared/ai.ts";

const ALIASES: Record<string, string> = {
  excel: "microsoft excel",
  "ms excel": "microsoft excel",
  "customer support": "customer service",
  "customer care": "customer service",
  ig: "instagram",
  "react.js": "react",
  reactjs: "react",
  nextjs: "next.js",
  "inventory management": "stock management",
};

function canonical(v: string) {
  const s = v.toLowerCase().trim().replace(/\s+/g, " ");
  return ALIASES[s] || s;
}

function cleanPublicHttpsUrl(value: string): URL {
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    throw new EdgeError("Enter a full https:// source URL.");
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) {
    throw new EdgeError("Use a public HTTPS URL without credentials or a custom port.");
  }
  const host = u.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) ||
    host.startsWith("[")
  ) {
    throw new EdgeError("Only public source URLs can be imported.");
  }
  return u;
}

function htmlToText(html: string) {
  return html
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<\/(p|div|li|h[1-6]|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n/g, "\n")
    .trim()
    .slice(0, 50000);
}

function learningResourceUrl(value: string): { url: string; platform: "YouTube" | "Udemy" } | null {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    const host = u.hostname.toLowerCase();
    if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host) &&
      u.pathname === "/watch" &&
      /^[\w-]{11}$/.test(u.searchParams.get("v") || "")
    ) {
      return { url: `https://www.youtube.com/watch?v=${u.searchParams.get("v")}`, platform: "YouTube" };
    }
    if (host === "youtu.be" && /^\/[\w-]{11}\/?$/.test(u.pathname)) {
      return { url: `https://www.youtube.com/watch?v=${u.pathname.split("/")[1]}`, platform: "YouTube" };
    }
    if (["udemy.com", "www.udemy.com"].includes(host) && /^\/course\/[^/]+\/?$/.test(u.pathname)) {
      return { url: `https://www.udemy.com${u.pathname.replace(/\/$/, "")}/`, platform: "Udemy" };
    }
    return null;
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "search_jobs") {
      await requireCaller(req, "search", 6);
      const tavilyKey = Deno.env.get("TAVILY_API_KEY");
      if (!tavilyKey) {
        throw new EdgeError(
          "Live discovery is not connected yet. Add TAVILY_API_KEY to Supabase Edge Function secrets. Sample roles and manual imports are available now.",
          503,
          "SEARCH_NOT_CONFIGURED",
        );
      }
      const role = String(body?.role || "").trim().slice(0, 100);
      const location = body?.location === "Nigeria remote" ? "Nigeria remote" : "Kwara";
      if (role.length < 2) throw new EdgeError("Enter a role to search for.");
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tavilyKey}` },
        body: JSON.stringify({
          query: `${role} job vacancy ${location} apply`,
          topic: "general",
          search_depth: "basic",
          max_results: 6,
          include_answer: false,
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new EdgeError("Live search is unavailable right now.", 502);
      const data = await res.json();
      return jsonResponse({
        results: (data.results || []).map((r: { title: string; url: string; content?: string }) => ({
          title: r.title,
          url: r.url,
          snippet: (r.content || "").slice(0, 700),
        })),
        notice: "Discovery leads only. Import a result to review its actual vacancy and application details.",
      });
    }

    if (action === "search_x") {
      await requireCaller(req, "x-search", 4);
      const xToken = Deno.env.get("X_BEARER_TOKEN");
      if (!xToken) {
        throw new EdgeError(
          "X discovery needs X_BEARER_TOKEN in Supabase Edge Function secrets. You can paste a vacancy’s text without it.",
          503,
          "X_NOT_CONFIGURED",
        );
      }
      const rawRole = String(body?.role || "").replace(/[^\p{L}\p{N}\s-]/gu, " ").trim().slice(0, 100);
      if (rawRole.length < 2) throw new EdgeError("Enter a role such as social media assistant.");
      const location = body?.location === "Nigeria remote" ? "Nigeria remote" : "Kwara";
      const query = `"${rawRole}" ${
        location === "Kwara" ? "(Kwara OR Ilorin OR Offa)" : "(Nigeria OR Nigerian) remote"
      } (hiring OR vacancy OR recruitment OR apply) -is:retweet`;
      const params = new URLSearchParams({
        query,
        max_results: "10",
        "tweet.fields": "created_at,author_id,entities",
      });
      const res = await fetch(`https://api.x.com/2/tweets/search/recent?${params}`, {
        headers: { Authorization: `Bearer ${xToken}` },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new EdgeError(`X discovery is unavailable (${res.status}).`, 502);
      const data = await res.json();
      return jsonResponse({
        results: (data.data || []).map((p: { id: string; text: string }) => ({
          title: p.text.split("\n")[0].slice(0, 140),
          url: `https://x.com/i/status/${p.id}`,
          snippet: p.text,
        })),
        notice: "Recent X posts are discovery leads. Import and review them before treating them as vacancies.",
      });
    }

    if (action === "learning") {
      const { userClient } = await requireCaller(req, "learning", 6);
      const jobId = String(body?.jobId || "").slice(0, 150);
      const requestedSkill = String(body?.skill || "").trim().slice(0, 100);
      if (!jobId || !requestedSkill) throw new EdgeError("Choose a job and skill first.");

      const { data: job, error: jobErr } = await userClient
        .from("jobs")
        .select("id, title, required_skills, preferred_skills")
        .eq("id", jobId)
        .maybeSingle();
      if (jobErr || !job) throw new EdgeError("This opportunity was not found in your workspace.", 404);

      const allSkills = [...(job.required_skills || []), ...(job.preferred_skills || [])];
      const skill = allSkills.find((s) => canonical(s) === canonical(requestedSkill));
      if (!skill) throw new EdgeError("Choose a skill listed for this opportunity.", 400);

      const shortcuts = [
        {
          platform: "YouTube" as const,
          url: `https://www.youtube.com/results?${new URLSearchParams({
            search_query: `${skill} beginner tutorial practical project`,
          })}`,
        },
        {
          platform: "Udemy" as const,
          url: `https://www.udemy.com/courses/search/?${new URLSearchParams({ q: skill })}`,
        },
      ];

      const tavilyKey = Deno.env.get("TAVILY_API_KEY");
      if (!tavilyKey) {
        return jsonResponse({
          skill,
          resources: [],
          shortcuts,
          mode: "shortcuts",
          notices: [
            "Live resource search isn’t connected yet. Use the platform searches below to find resources directly.",
          ],
          searchedAt: null,
        });
      }

      const platforms = ["YouTube", "Udemy"] as const;
      const notices: string[] = [];
      const collected: {
        id: string;
        platform: "YouTube" | "Udemy";
        url: string;
        title: string;
        snippet: string;
        reason: string;
      }[] = [];

      await Promise.all(
        platforms.map(async (platform) => {
          try {
            const res = await fetch("https://api.tavily.com/search", {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${tavilyKey}` },
              body: JSON.stringify({
                query: `${skill} beginner ${platform === "YouTube" ? "tutorial practical project" : "course"}`,
                include_domains: [platform === "YouTube" ? "youtube.com" : "udemy.com"],
                search_depth: "basic",
                max_results: 6,
                include_answer: false,
              }),
              signal: AbortSignal.timeout(18000),
            });
            if (!res.ok) throw new Error("unavailable");
            const data = await res.json();
            for (const r of data.results || []) {
              const link = learningResourceUrl(String(r.url || ""));
              if (link && link.platform === platform) {
                collected.push({
                  id: `${platform.toLowerCase()}-${encodeURIComponent(link.url)}`,
                  platform,
                  url: link.url,
                  title: String(r.title || "").slice(0, 240),
                  snippet: String(r.content || "").slice(0, 1200),
                  reason: "Found for this skill. Review the resource description to check its level and coverage.",
                });
              }
            }
          } catch {
            notices.push(`${platform} search is unavailable right now. You can still search that platform directly.`);
          }
        }),
      );

      let resources = collected.filter((r, i) => collected.findIndex((v) => v.url === r.url) === i);
      let mode: "shortcuts" | "search_results" | "ai_ranked" = resources.length
        ? "search_results"
        : "shortcuts";

      if (resources.length && edgeSettings().ai !== "local") {
        try {
          const ranked = await callStructuredAI<{ picks: { id: string; reason: string }[] }>(
            `${SHARED_PROMPT}\nRank only the supplied search results for a beginner learning the selected skill for the target role into JSON { "picks": [{ "id": "", "reason": "" }] }. Never invent URLs or courses. Return up to six picks.`,
            JSON.stringify({ skill, target_role: job.title, available_resources: resources }),
          );
          const seen = new Set<string>();
          const picked = (ranked.picks || []).flatMap((p) => {
            const match = resources.find((r) => r.id === p.id);
            if (!match || seen.has(p.id)) return [];
            seen.add(p.id);
            return [{ ...match, reason: String(p.reason || match.reason).slice(0, 500) }];
          });
          if (picked.length) {
            resources = picked;
            mode = "ai_ranked";
          }
        } catch {
          notices.push("AI ranking is unavailable. Showing the original search results.");
        }
      }

      return jsonResponse({
        skill,
        resources: resources.slice(0, 6),
        shortcuts,
        mode,
        notices,
        searchedAt: new Date().toISOString(),
      });
    }

    if (action === "import_url") {
      const { user, userClient } = await requireCaller(req, "import", 6);
      const u = cleanPublicHttpsUrl(String(body?.url || ""));
      const { data: dup } = await userClient
        .from("leads")
        .select("id")
        .eq("source_url", u.href)
        .maybeSingle();
      if (dup) {
        throw new EdgeError(
          "You have already imported this source. Open it in your review queue.",
          409,
          "DUPLICATE_SOURCE",
        );
      }

      let text = "";
      let media: MediaInput | undefined;
      let finalUrl = u.href;
      const sourceLabel = u.hostname;

      const xId = /(^|\.)(x\.com|twitter\.com)$/.test(u.hostname)
        ? u.pathname.match(/\/status\/(\d+)/)?.[1]
        : undefined;

      if (xId) {
        const xToken = Deno.env.get("X_BEARER_TOKEN");
        if (!xToken) {
          throw new EdgeError(
            "X imports need X_BEARER_TOKEN in Edge Function secrets. Paste the post text or upload its flyer to continue.",
            503,
            "X_NOT_CONFIGURED",
          );
        }
        const res = await fetch(
          `https://api.x.com/2/tweets/${xId}?tweet.fields=created_at,entities,note_tweet`,
          { headers: { Authorization: `Bearer ${xToken}` }, signal: AbortSignal.timeout(12000) },
        );
        if (!res.ok) throw new EdgeError("Could not read that X post. Paste its text instead.", 422);
        const post = await res.json();
        text = post.data?.note_tweet?.text || post.data?.text || "";
      } else if (/^(www\.)?(youtube\.com|youtu\.be)$/.test(u.hostname)) {
        media = { mimeType: "video/mp4", uri: u.href };
        text = `Source URL: ${u.href}. Extract vacancies and application instructions from the public recruitment video.`;
      } else if (/(^|\.)(tiktok\.com|instagram\.com)$/.test(u.hostname)) {
        throw new EdgeError(
          "This platform does not provide a supported public media import yet. Paste the vacancy text or upload a permitted screenshot.",
          422,
          "UNSUPPORTED_SOURCE",
        );
      } else {
        const res = await fetch(u.href, {
          headers: {
            "User-Agent": "TalentKwara/0.2 (opportunity source reader)",
            Accept: "text/html,text/plain,application/json",
          },
          redirect: "follow",
          signal: AbortSignal.timeout(12000),
        });
        if (!res.ok) {
          throw new EdgeError("The source could not be read. Paste its text or upload a screenshot.", 422);
        }
        if (!/text\/|application\/json/i.test(res.headers.get("content-type") || "")) {
          throw new EdgeError("This link is not a readable web page. Upload the image or video file instead.", 415);
        }
        finalUrl = cleanPublicHttpsUrl(res.url || u.href).href;
        text = htmlToText((await res.text()).slice(0, 1_500_000));
      }

      if (!media && text.trim().length < 20) {
        throw new EdgeError("Could not extract enough vacancy text from that link. Paste the details instead.", 422);
      }

      const mode = edgeSettings().ai;
      let opportunities: ReturnType<typeof localOpportunityFromText>[] = [];
      let warnings: string[] = [];

      if (mode === "local" && !media) {
        if (
          !/(?:\b(hiring|vacancy|recruitment|apply|send your cv|we are looking)\b|\b(job title|position|role)\s*:)/i.test(
            text,
          )
        ) {
          opportunities = [];
          warnings = ["No explicit recruitment announcement was detected."];
        } else {
          opportunities = [localOpportunityFromText(text)];
          warnings = ["Basic text extraction only. Review every field before adding this opportunity."];
        }
      } else {
        const res = await callStructuredAI<{
          opportunities: ReturnType<typeof localOpportunityFromText>[];
          warnings: string[];
        }>(
          EXTRACTOR_PROMPT,
          JSON.stringify({ source_text: text, retrieved_at: new Date().toISOString() }),
          media,
        );
        opportunities = Array.isArray(res.opportunities) ? res.opportunities.slice(0, 10) : [];
        warnings = Array.isArray(res.warnings) ? [...res.warnings] : [];
      }

      const isDemo = /\b(fictional|illustrative|sample (vacancy|text|job))\b/i.test(text);
      const rows = opportunities.map((o) => ({
        user_id: user.id,
        title: (o.title || "").slice(0, 200),
        company: (o.company || "").slice(0, 200),
        location: (o.location || "").slice(0, 200),
        work_mode: ["onsite", "hybrid", "remote", "unknown"].includes(o.workMode) ? o.workMode : "unknown",
        eligible_countries: (o.eligibleCountries || []).slice(0, 30),
        description: (o.description || "").slice(0, 15000),
        required_skills: (o.requiredSkills || []).slice(0, 60),
        preferred_skills: (o.preferredSkills || []).slice(0, 30),
        salary: (o.salary || "").slice(0, 300),
        deadline: o.deadline || null,
        application_type: [
          "external_form",
          "email",
          "whatsapp",
          "direct_message",
          "walk_in",
          "unknown",
        ].includes(o.applicationType)
          ? o.applicationType
          : "unknown",
        application_destination: o.applicationDestination || null,
        subject_line: o.subjectLine || null,
        required_documents: (o.requiredDocuments || []).slice(0, 20),
        instructions: (o.instructions || "").slice(0, 4000),
        evidence: Array.isArray(o.evidence) ? o.evidence.slice(0, 80) : [],
        questions: (o.questions || []).slice(0, 10),
        source_url: finalUrl,
        source_label: sourceLabel,
        raw_text: media ? "Video content not retained. Check the original link." : text,
        status: "needs_review",
        warnings,
        is_demo: isDemo,
      }));

      let inserted: Record<string, unknown>[] = [];
      if (rows.length) {
        const { data, error } = await userClient.from("leads").insert(rows).select("*");
        if (error) throw new EdgeError(error.message, 400);
        inserted = data || [];
      }
      return jsonResponse({ leads: inserted, warnings, mode });
    }

    throw new EdgeError("Unknown discovery action.", 400);
  } catch (e) {
    return errorResponse(e);
  }
});
