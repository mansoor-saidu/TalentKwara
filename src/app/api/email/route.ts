import { NextResponse } from "next/server";
import { z } from "zod";
import { applicationMessage, tailorProfile } from "@/lib/cv";
import { demoJobs } from "@/lib/demo";
import { matchJob } from "@/lib/matching";
import { AppError, assertSameOrigin, failure, rateLimit, readJson } from "@/lib/server/http";
import { generatePDF } from "@/lib/server/pdf";
import { readWorkspace, workspaceId } from "@/lib/server/store";
import {
  getAuthenticatedSupabase,
  readServerSharedJobs,
  readServerSupabaseWorkspace,
} from "@/lib/server/supabase-workspace";

export const runtime = "nodejs";

const emailRequestSchema = z.object({
  kind: z.enum(["welcome", "cv_ready", "application_pack"]),
  jobId: z.string().max(150).optional(),
  attachCv: z.boolean().optional(),
  messageDraft: z.string().max(6000).optional(),
});

function emailWorkerConfig() {
  const url = process.env.EMAIL_WORKER_URL?.trim() || "";
  const secret = process.env.EMAIL_WORKER_SECRET?.trim() || "";
  return { url, secret, configured: Boolean(url && secret) };
}

export async function GET() {
  const { configured } = emailWorkerConfig();
  return NextResponse.json(
    {
      configured,
      sender: "welcome@talentkwara.biztools.com.ng",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const input = emailRequestSchema.parse(await readJson(req));

    const auth = await getAuthenticatedSupabase();
    const id = auth ? auth.user.id : await workspaceId();
    rateLimit(`${id}:email`, 5);

    const { url, secret, configured } = emailWorkerConfig();
    if (!configured) {
      throw new AppError(
        "Email delivery is not connected yet. Deploy the Cloudflare Email Worker (`npm run email:deploy`) and set EMAIL_WORKER_URL and EMAIL_WORKER_SECRET on the server.",
        503,
        "EMAIL_NOT_CONFIGURED",
      );
    }

    const data = auth
      ? await readServerSupabaseWorkspace(auth.supabase, auth.user.id)
      : {
          workspace: readWorkspace(id),
          sampleJobs: await readServerSharedJobs().catch(() => demoJobs),
        };

    const profile = data.workspace.profile;
    // Security invariant: only send to the signed-in user's own verified email or their confirmed profile email.
    const recipient = (auth?.user.email || (profile.confirmed ? profile.email : "") || "").trim();
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      throw new AppError(
        "Add and confirm your email address on your profile (or sign in) before emailing yourself.",
        422,
        "RECIPIENT_REQUIRED",
      );
    }

    const allJobs = [...data.sampleJobs, ...data.workspace.jobs];
    const job = input.jobId ? allJobs.find((j) => j.id === input.jobId) : undefined;
    if (input.jobId && !job) {
      throw new AppError("This opportunity was not found in your workspace.", 404);
    }

    let attachments: { filename: string; type: string; content: string }[] | undefined;
    if (input.kind !== "welcome" && input.attachCv !== false) {
      if (!profile.confirmed || !profile.name.trim() || !profile.skills.some((s) => s.trim())) {
        throw new AppError(
          "Confirm your name, skills and profile facts before emailing your PDF CV.",
          422,
          "PROFILE_INCOMPLETE",
        );
      }
      const tailored = tailorProfile(profile, job);
      const pdfBuffer = await generatePDF(tailored);
      const safeName =
        profile.name.replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 70) || "TalentKwara-Candidate";
      attachments = [
        {
          filename: `${safeName}-CV.pdf`,
          type: "application/pdf",
          content: Buffer.from(pdfBuffer).toString("base64"),
        },
      ];
    }

    const match = job && profile.confirmed ? matchJob(profile, job) : null;
    const draftText =
      input.kind === "application_pack"
        ? (input.messageDraft?.trim() || (job ? applicationMessage(profile, job) : ""))
        : undefined;

    const workerRes = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        kind: input.kind,
        to: recipient,
        name: profile.name || auth?.user.email?.split("@")[0] || "",
        jobTitle: job?.title,
        company: job?.company,
        fitScore: match?.score,
        skills: profile.skills,
        messageDraft: draftText,
        attachments,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const workerBody = (await workerRes.json().catch(() => ({}))) as {
      ok?: boolean;
      messageId?: string;
      error?: string;
      code?: string;
    };

    if (!workerRes.ok || !workerBody.ok) {
      throw new AppError(
        workerBody.error || "Email delivery failed. Check your Cloudflare Email Sending configuration.",
        workerRes.status >= 400 && workerRes.status < 600 ? workerRes.status : 502,
        workerBody.code || "EMAIL_SEND_FAILED",
      );
    }

    return NextResponse.json(
      {
        ok: true,
        to: recipient,
        messageId: workerBody.messageId,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return failure(e);
  }
}
