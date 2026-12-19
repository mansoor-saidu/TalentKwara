import { NextResponse } from "next/server";
import { z } from "zod";
import { canonical } from "@/lib/matching";
import { AppError, assertSameOrigin, failure, rateLimit, readJson } from "@/lib/server/http";
import { readWorkspace, workspaceId } from "@/lib/server/store";
import {
  getAuthenticatedSupabase,
  readServerSharedJobs,
  readServerSupabaseWorkspace,
} from "@/lib/server/supabase-workspace";
import { findLearningResources } from "@/lib/server/learning";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const auth = await getAuthenticatedSupabase();
    const id = auth ? auth.user.id : await workspaceId();
    rateLimit(`${id}:learning`, 6);

    const input = z
      .object({ jobId: z.string().max(150), skill: z.string().trim().min(1).max(100) })
      .parse(await readJson(req));

    if (auth) {
      const { workspace, sampleJobs } = await readServerSupabaseWorkspace(auth.supabase, auth.user.id);
      const job = [...sampleJobs, ...workspace.jobs].find((j) => j.id === input.jobId);
      if (!job) throw new AppError("This opportunity was not found in your workspace.", 404);
      const skill = [...job.requiredSkills, ...job.preferredSkills].find(
        (s) => canonical(s) === canonical(input.skill),
      );
      if (!skill) throw new AppError("Choose a skill listed for this opportunity.");

      const { data, error } = await auth.supabase.functions.invoke("tk-discover", {
        body: { action: "learning", jobId: job.id, skill },
      });
      if (!error && data) {
        return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
      }
      return NextResponse.json(await findLearningResources(skill, job.title), {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const sampleJobs = await readServerSharedJobs();
    const job = [...sampleJobs, ...readWorkspace(id).jobs].find((j) => j.id === input.jobId);
    if (!job) throw new AppError("This opportunity was not found in your workspace.", 404);
    const skill = [...job.requiredSkills, ...job.preferredSkills].find(
      (s) => canonical(s) === canonical(input.skill),
    );
    if (!skill) throw new AppError("Choose a skill listed for this opportunity.");
    return NextResponse.json(await findLearningResources(skill, job.title), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return failure(e);
  }
}
