import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, assertSameOrigin, failure, readJson, rateLimit } from "@/lib/server/http";
import { getAuthenticatedSupabase } from "@/lib/server/supabase-workspace";
import { workspaceId } from "@/lib/server/store";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const auth = await getAuthenticatedSupabase();
    rateLimit(`${auth ? auth.user.id : await workspaceId()}:x-search`, 4);
    const input = z.object({ role: z.string().min(2).max(100), location: z.enum(["Kwara", "Nigeria remote"]) }).parse(await readJson(req));
    if (!process.env.X_BEARER_TOKEN) {
      if (auth) {
        const { data, error } = await auth.supabase.functions.invoke("tk-discover", {
          body: { action: "search_x", role: input.role, location: input.location },
        });
        if (!error && data?.results) return NextResponse.json(data);
      }
      throw new AppError("X discovery needs X_BEARER_TOKEN on the server. You can paste a vacancy’s text without it.", 503, "X_NOT_CONFIGURED");
    }
    const role = input.role.replace(/[^\p{L}\p{N}\s-]/gu, " ").trim();
    if (role.length < 2) throw new AppError("Enter a role such as social media assistant.");
    const query = `"${role}" ${input.location === "Kwara" ? "(Kwara OR Ilorin OR Offa)" : "(Nigeria OR Nigerian) remote"} (hiring OR vacancy OR recruitment OR apply) -is:retweet`;
    const params = new URLSearchParams({ query, max_results: "10", "tweet.fields": "created_at,author_id,entities" });
    const res = await fetch(`https://api.x.com/2/tweets/search/recent?${params}`, { headers: { Authorization: `Bearer ${process.env.X_BEARER_TOKEN}` }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new AppError(`X discovery is unavailable (${res.status}). Check API access and credits.`, 502);
    const data = await res.json();
    return NextResponse.json({ results: (data.data || []).map((p: { id: string; text: string }) => ({ title: p.text.split("\n")[0].slice(0, 140), url: `https://x.com/i/status/${p.id}`, snippet: p.text })), notice: "Recent X posts are discovery leads. Import and review them before treating them as vacancies." });
  } catch (e) { return failure(e); }
}
