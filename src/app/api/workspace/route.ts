import { NextResponse } from "next/server";
import { z } from "zod";
import { profileSchema, applicationSchema } from "@/lib/schemas";
import { AppError, assertSameOrigin, failure, readJson } from "@/lib/server/http";
import { workspaceId, readWorkspace, updateWorkspace, deleteWorkspace } from "@/lib/server/store";
import {
  getAuthenticatedSupabase,
  readServerSharedJobs,
  readServerSupabaseWorkspace,
} from "@/lib/server/supabase-workspace";
import { settings } from "@/lib/server/ai";
import { demoJobs } from "@/lib/demo";
import type { Json } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

export async function GET() {
  try {
    const auth = await getAuthenticatedSupabase();
    if (auth) {
      const { workspace, sampleJobs } = await readServerSupabaseWorkspace(auth.supabase, auth.user.id);
      return NextResponse.json(
        {
          ...workspace,
          sampleJobs,
          settings: { ...settings(), backend: "supabase" },
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const [id, sampleJobs] = await Promise.all([workspaceId(), readServerSharedJobs()]);
    return NextResponse.json(
      { ...readWorkspace(id), sampleJobs, settings: { ...settings(), backend: "local" } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return failure(e);
  }
}

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    const input = z
      .discriminatedUnion("action", [
        z.object({ action: z.literal("profile"), profile: profileSchema }),
        z.object({ action: z.literal("application"), application: applicationSchema }),
        z.object({ action: z.literal("remove_application"), jobId: z.string() }),
        z.object({ action: z.literal("delete_lead"), id: z.string() }),
      ])
      .parse(await readJson(req));

    const auth = await getAuthenticatedSupabase();
    if (auth) {
      if (input.action === "profile") {
        const { error } = await auth.supabase.rpc("save_profile", {
          p: input.profile as unknown as Json,
        });
        if (error) throw new AppError(error.message, 400);
      } else if (input.action === "application") {
        const { error } = await auth.supabase.from("applications").upsert(
          {
            user_id: auth.user.id,
            job_id: input.application.jobId,
            status: input.application.status,
            notes: input.application.notes ?? "",
          },
          { onConflict: "user_id,job_id" },
        );
        if (error) throw new AppError(error.message, 400);
      } else if (input.action === "remove_application") {
        const { error } = await auth.supabase
          .from("applications")
          .delete()
          .eq("user_id", auth.user.id)
          .eq("job_id", input.jobId);
        if (error) throw new AppError(error.message, 400);
      } else if (input.action === "delete_lead") {
        const { error } = await auth.supabase.from("leads").delete().eq("id", input.id);
        if (error) throw new AppError(error.message, 400);
      }

      const { workspace } = await readServerSupabaseWorkspace(auth.supabase, auth.user.id);
      return NextResponse.json(workspace);
    }

    const id = await workspaceId();
    const w = updateWorkspace(id, (w) => {
      if (input.action === "profile") w.profile = input.profile;
      if (input.action === "application") {
        if (![...demoJobs, ...w.jobs].some((j) => j.id === input.application.jobId)) {
          throw new Error("Unknown job");
        }
        w.applications = [
          ...w.applications.filter((a) => a.jobId !== input.application.jobId),
          { ...input.application, updatedAt: new Date().toISOString() },
        ];
      }
      if (input.action === "remove_application") {
        w.applications = w.applications.filter((a) => a.jobId !== input.jobId);
      }
      if (input.action === "delete_lead") {
        w.leads = w.leads.filter((l) => l.id !== input.id);
      }
      return w;
    });
    return NextResponse.json(w);
  } catch (e) {
    return failure(e);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const auth = await getAuthenticatedSupabase();
    if (auth) {
      const { error } = await auth.supabase.rpc("reset_workspace");
      if (error) throw new AppError(error.message, 400);
      return NextResponse.json({ ok: true });
    }
    deleteWorkspace(await workspaceId());
    return NextResponse.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
