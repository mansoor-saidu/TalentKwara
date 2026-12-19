import { NextResponse } from "next/server";
import { z } from "zod";
import { generateLinkedInProfile } from "@/lib/export/linkedin";
import { generateCoverLetter } from "@/lib/export/cover-letter";
import { tailorProfile } from "@/lib/cv";
import { generatePDF } from "@/lib/server/pdf";
import { assertSameOrigin, AppError, failure, readJson, rateLimit } from "@/lib/server/http";
import { readWorkspace, workspaceId } from "@/lib/server/store";
import { getAuthenticatedSupabase, readServerSupabaseWorkspace } from "@/lib/server/supabase-workspace";
import { demoJobs } from "@/lib/demo";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const input = z.object({ type: z.enum(["pdf", "linkedin", "cover-letter", "all-in-one"]), jobId: z.string().max(150).optional() }).parse(await readJson(req));
    const auth = await getAuthenticatedSupabase();
    const id = auth?.user.id || await workspaceId(); rateLimit(`${id}:export`, 15);
    const data = auth ? await readServerSupabaseWorkspace(auth.supabase, id) : { workspace: readWorkspace(id), sampleJobs: demoJobs };
    const p = data.workspace.profile;
    if (!p.confirmed || !p.name.trim()) throw new AppError("Confirm your profile facts before exporting.", 422);
    const job = [...data.sampleJobs, ...data.workspace.jobs].find(j => j.id === input.jobId);
    if (input.jobId && !job) throw new AppError("This opportunity was not found in your workspace.", 404);
    if (input.type === "cover-letter" && !job) throw new AppError("Select an opportunity for the cover letter.", 400);
    if (input.type === "pdf") {
      const pdf = await generatePDF(tailorProfile(p, job));
      return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="TalentKwara-CV.pdf"', "Cache-Control": "no-store" } });
    }
    const linkedIn = generateLinkedInProfile(p);
    const coverLetter = job ? generateCoverLetter(p, job) : null;
    return NextResponse.json(input.type === "linkedin" ? { content: linkedIn, format: "text" } : input.type === "cover-letter" ? { content: coverLetter, format: "text" } : { linkedIn, coverLetter, pdfAvailable: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return failure(e); }
}
