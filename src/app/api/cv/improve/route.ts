import { NextResponse } from "next/server";
import { z } from "zod";
import { profileSchema } from "@/lib/schemas";
import { SHARED } from "@/lib/ai/prompts";
import { settings, structuredAI } from "@/lib/server/ai";
import { AppError, assertSameOrigin, failure, readJson, rateLimit } from "@/lib/server/http";
import { getAuthenticatedSupabase } from "@/lib/server/supabase-workspace";
import { workspaceId } from "@/lib/server/store";
const responseSchema = z.object({ suggestions: z.array(z.object({ experienceId: z.string(), original: z.string(), proposed: z.string(), reason: z.string() })).max(20), questions: z.array(z.string()).max(3) });
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const auth = await getAuthenticatedSupabase();
    rateLimit(`${auth ? auth.user.id : await workspaceId()}:improve`, 6);
    const input = z.object({ profile: profileSchema }).parse(await readJson(req));
    if (!input.profile.experience.some(e => e.bullets.some(b => b.trim()))) throw new AppError("Add an activity you actually performed before polishing its wording.");
    if (settings().ai === "local") {
      if (auth) {
        const { data, error } = await auth.supabase.functions.invoke("tk-ai", {
          body: { action: "improve_cv", profile: input.profile },
        });
        if (!error && data) return NextResponse.json(data);
      }
      return NextResponse.json({ mode: "local", suggestions: [], questions: ["What did you do, which tool did you use, and who did it help?", "Is there a result you can confirm? Leave numbers out if you are unsure."] });
    }
    const result = await structuredAI(responseSchema, `${SHARED}\nPolish the supplied experience bullets without changing their meaning. Each proposal must reference the exact original bullet and its experienceId. Improve grammar and action verbs only. Do not add activities, tools, outcomes, scope, proficiency, employers or numbers. Avoid claims such as increased, improved, led or optimized unless that result or responsibility is explicit. Keep informal experience honest. If a stronger bullet needs more facts, ask up to three questions instead. Proposals are unconfirmed suggestions, never saved automatically.`, JSON.stringify(input.profile));
    result.suggestions = result.suggestions.filter(s => {
      const exp = input.profile.experience.find(e => e.id === s.experienceId);
      if (!exp?.bullets.includes(s.original)) return false;
      const originalNumbers = new Set(s.original.match(/\d+(?:[.,]\d+)?%?/g) || []);
      return (s.proposed.match(/\d+(?:[.,]\d+)?%?/g) || []).every(n => originalNumbers.has(n));
    });
    return NextResponse.json({ ...result, mode: settings().ai });
  } catch (e) { return failure(e); }
}
