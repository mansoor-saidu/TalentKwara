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
    rateLimit(`${auth ? auth.user.id : await workspaceId()}:search`, 6);
    const input = z.object({ role: z.string().min(2).max(100), location: z.enum(["Kwara", "Nigeria remote"]) }).parse(await readJson(req));
    if (!process.env.TAVILY_API_KEY) {
      if (auth) {
        const { data, error } = await auth.supabase.functions.invoke("tk-discover", {
          body: { action: "search_jobs", role: input.role, location: input.location },
        });
        if (!error && data?.results) return NextResponse.json(data);
      }
      throw new AppError("Live discovery is not connected yet. Add TAVILY_API_KEY on the server. Curated sample roles and manual imports are available now.", 503, "SEARCH_NOT_CONFIGURED");
    }
    const res = await fetch("https://api.tavily.com/search", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TAVILY_API_KEY}` }, body: JSON.stringify({ query: `${input.role} job vacancy ${input.location} apply`, topic: "general", search_depth: "basic", max_results: 6, include_answer: false }), signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new AppError("Live search is unavailable right now. Try again later or import a source directly.", 502);
    const data = await res.json();
    return NextResponse.json({ results: (data.results || []).map((r: { title: string; url: string; content: string }) => ({ title: r.title, url: r.url, snippet: r.content?.slice(0, 700) || "" })), notice: "Discovery leads only. Import a result to review its actual vacancy and application details." });
  } catch (e) { return failure(e); }
}
