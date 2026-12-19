import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, AppError, failure, readJson, rateLimit } from "@/lib/server/http";
import { workspaceId, readWorkspace, updateWorkspace } from "@/lib/server/store";
import { getAuthenticatedSupabase, readServerSupabaseWorkspace } from "@/lib/server/supabase-workspace";
import { demoJobs } from "@/lib/demo";
import { careerTargetJob, careerTargetSchema } from "@/lib/career-target";
import { readLiveJobFeeds } from "@/lib/server/job-feeds";
import { tailorProfile } from "@/lib/cv";
import { generatePDF } from "@/lib/server/pdf";
import type { Json } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const input = z.object({ jobId: z.string().optional(), versionId: z.string().optional(), target: careerTargetSchema.optional() }).parse(await readJson(req));

    const auth = await getAuthenticatedSupabase();
    if (auth) {
      rateLimit(`${auth.user.id}:pdf`, 10);
      const { workspace: w, sampleJobs } = await readServerSupabaseWorkspace(auth.supabase, auth.user.id);
      const version = input.versionId ? w.cvExports?.find((v) => v.id === input.versionId) : undefined;
      if (input.versionId && !version) {
        throw new AppError("This CV version was not found in your workspace.", 404);
      }

      if (version?.storagePath) {
        const { data: storedBlob } = await auth.supabase.storage
          .from("cv-exports")
          .download(version.storagePath);
        if (storedBlob) {
          const safeName = version.profile.name.replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 70) || "candidate";
          return new Response(new Uint8Array(await storedBlob.arrayBuffer()), {
            headers: {
              "Content-Type": "application/pdf",
              "Content-Disposition": `attachment; filename="${safeName}-CV.pdf"`,
              "Cache-Control": "no-store",
            },
          });
        }
      }

      const profile = version?.profile || w.profile;
      if (!profile.confirmed || !profile.name.trim() || !profile.skills.some((s) => s.trim())) {
        throw new AppError("Confirm your name, skills and profile facts before exporting your CV.", 422, "PROFILE_INCOMPLETE");
      }
      const knownJob = [...sampleJobs, ...w.jobs].find((j) => j.id === input.jobId);
      const liveJob = input.jobId && !knownJob ? (await readLiveJobFeeds()).jobs.find(j => j.id === input.jobId) : undefined;
      const job = input.target ? careerTargetJob(input.target) : knownJob || liveJob;
      if (input.jobId && !job) throw new AppError("This job is no longer available. Choose another role or enter its requirements.", 404);

      const tailored = version ? profile : tailorProfile(profile, job);
      const buffer = await generatePDF(tailored);

      if (!version) {
        const exportId = crypto.randomUUID();
        const storagePath = `${auth.user.id}/${exportId}.pdf`;
        const { error: upErr } = await auth.supabase.storage
          .from("cv-exports")
          .upload(storagePath, buffer, {
            contentType: "application/pdf",
            upsert: true,
          });
        await auth.supabase.from("cv_exports").insert({
          id: exportId,
          user_id: auth.user.id,
          job_id: job?.id === "__target" || liveJob ? null : job?.id || null,
          label: job ? `${job.title}${job.isDemo ? " (sample)" : ""}` : "General CV",
          profile: tailored as unknown as NonNullable<Json>,
          storage_path: upErr ? null : storagePath,
        });
      }

      const name = profile.name.replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 70) || "candidate";
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${name}-CV.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const id = await workspaceId();
    rateLimit(`${id}:pdf`, 10);
    const w = readWorkspace(id);
    const version = input.versionId ? w.cvExports?.find((v) => v.id === input.versionId) : undefined;
    if (input.versionId && !version) throw new AppError("This CV version was not found in your workspace.", 404);
    const profile = version?.profile || w.profile;
    if (!profile.confirmed || !profile.name.trim() || !profile.skills.some((s) => s.trim())) {
      throw new AppError("Confirm your name, skills and profile facts before exporting your CV.", 422, "PROFILE_INCOMPLETE");
    }
    const knownJob = [...demoJobs, ...w.jobs].find((j) => j.id === input.jobId);
    const liveJob = input.jobId && !knownJob ? (await readLiveJobFeeds()).jobs.find(j => j.id === input.jobId) : undefined;
    const job = input.target ? careerTargetJob(input.target) : knownJob || liveJob;
    if (input.jobId && !job) throw new AppError("This job is no longer available. Choose another role or enter its requirements.", 404);
    const tailored = version ? profile : tailorProfile(profile, job);
    const buffer = await generatePDF(tailored);
    if (!version) {
      updateWorkspace(id, (current) => ({
        ...current,
        cvExports: [
          {
            id: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
            jobId: job?.id === "__target" ? null : job?.id || null,
            label: job ? `${job.title}${job.isDemo ? " (sample)" : ""}` : "General CV",
            profile: tailored,
          },
          ...(current.cvExports || []),
        ].slice(0, 20),
      }));
    }
    const name = profile.name.replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 70) || "candidate";
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}-CV.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
