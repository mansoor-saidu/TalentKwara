import { NextResponse } from "next/server";
import { z } from "zod";
import { translateKwaraSkill, extractKwaraSkills } from "@/lib/kwara/skills";
import { formalizeExperience } from "@/lib/kwara/experience";
import { categorizeKwaraJob } from "@/lib/kwara/jobs";
import { assertSameOrigin, failure, readJson, rateLimit } from "@/lib/server/http";
import { workspaceId } from "@/lib/server/store";
export const runtime = "nodejs";
const inputSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("translate_skill"), data: z.object({ skill: z.string().max(200) }) }),
  z.object({ type: z.literal("extract_skills"), data: z.object({ text: z.string().max(10000) }) }),
  z.object({ type: z.literal("formalize_experience"), data: z.object({ text: z.string().max(3000) }) }),
  z.object({ type: z.literal("categorize_job"), data: z.object({ title: z.string().max(200), location: z.string().max(200) }) }),
]);
export async function POST(req: Request) {
  try {
    assertSameOrigin(req); rateLimit(`${await workspaceId()}:kwara`, 30);
    const input = inputSchema.parse(await readJson(req));
    switch (input.type) {
      case "translate_skill": return NextResponse.json({ original: input.data.skill, translated: translateKwaraSkill(input.data.skill) });
      case "extract_skills": return NextResponse.json({ skills: extractKwaraSkills(input.data.text) });
      case "formalize_experience": return NextResponse.json({ suggestions: formalizeExperience(input.data.text) });
      case "categorize_job": return NextResponse.json({ category: categorizeKwaraJob(input.data.title, input.data.location) });
    }
  } catch (e) { return failure(e); }
}
