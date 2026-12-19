import { NextResponse } from "next/server";
import { z } from "zod";
import { opportunitySchema, type Lead } from "@/lib/schemas";
import { assertSameOrigin, AppError, failure, readJson, rateLimit } from "@/lib/server/http";
import { workspaceId, readWorkspace, updateWorkspace } from "@/lib/server/store";
import { getAuthenticatedSupabase, readServerSupabaseWorkspace } from "@/lib/server/supabase-workspace";
import { cleanSourceUrl, safeFetchText, htmlToText, xPostId, fetchXPost } from "@/lib/server/sources";
import { extractOpportunities, leadToJob } from "@/lib/server/opportunities";
import type { MediaInput } from "@/lib/server/ai";
import type { Json, Tables } from "@/lib/supabase/database.types";
import { rowToJob, rowToLead } from "@/lib/supabase/mappers";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const auth = await getAuthenticatedSupabase();
    const id = auth ? auth.user.id : await workspaceId();
    rateLimit(`${id}:import`, 6);

    const length = Number(req.headers.get("content-length") || 0);
    if (length > 12 * 1024 * 1024) throw new AppError("Choose a file smaller than 10 MB.", 413);

    let text = "";
    let sourceUrl: string | null = null;
    let sourceLabel = "Pasted vacancy";
    let media: MediaInput | undefined;
    let mediaPath: string | null = null;

    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw new AppError("Choose a recruitment image or video.");
      if (file.size > 10 * 1024 * 1024) throw new AppError("Choose a file smaller than 10 MB.", 413);
      if (
        !["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"].includes(
          file.type,
        )
      ) {
        throw new AppError("Choose a JPG, PNG, WebP, MP4, WebM or MOV file.", 415);
      }

      if (auth) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80);
        const path = `${auth.user.id}/${crypto.randomUUID()}-${safeName}`;
        const { error: upErr } = await auth.supabase.storage
          .from("vacancy-media")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) throw new AppError(`Media upload failed: ${upErr.message}`, 502, "STORAGE_UPLOAD_FAILED");
        mediaPath = path;
      }

      media = { mimeType: file.type, data: Buffer.from(await file.arrayBuffer()).toString("base64") };
      sourceLabel = `Uploaded ${file.type.startsWith("video") ? "video" : "flyer"}: ${file.name.slice(0, 160)}`;
      text = "Extract each explicit vacancy from this source. Preserve evidence and timestamps; flag unreadable information.";
    } else {
      const input = z
        .object({ text: z.string().max(50000).optional(), url: z.string().max(2000).optional() })
        .parse(await readJson(req));
      text = input.text?.trim() || "";
      if (input.url) {
        const u = cleanSourceUrl(input.url);
        sourceUrl = u.href;
        sourceLabel = u.hostname;
        if (auth) {
          const { data: dup } = await auth.supabase
            .from("leads")
            .select("id")
            .eq("source_url", sourceUrl)
            .maybeSingle();
          if (dup) {
            throw new AppError(
              "You have already imported this source. Open it in your review queue.",
              409,
              "DUPLICATE_SOURCE",
            );
          }
        } else {
          const duplicate = readWorkspace(id).leads.find((l) => l.sourceUrl === sourceUrl);
          if (duplicate) {
            throw new AppError(
              "You have already imported this source. Open it in your review queue.",
              409,
              "DUPLICATE_SOURCE",
            );
          }
        }
        const postId = xPostId(u);
        if (postId) {
          const post = await fetchXPost(postId);
          text = post.text;
          if (post.media.length) {
            text +=
              "\nAttached media exists. Upload any recruitment flyer or video separately if its content is not in the post text.";
          }
        } else if (/^(www\.)?(youtube\.com|youtu\.be)$/.test(u.hostname)) {
          media = { mimeType: "video/mp4", uri: u.href };
          text = `Source URL: ${u.href}. Extract vacancies and application instructions from the public recruitment video.`;
        } else if (/(^|\.)(tiktok\.com|instagram\.com)$/.test(u.hostname)) {
          throw new AppError(
            "This platform does not provide a supported public media import here yet. Paste the vacancy text or upload a permitted screenshot or video.",
            422,
            "UNSUPPORTED_SOURCE",
          );
        } else {
          const page = await safeFetchText(u.href);
          text = htmlToText(page.text);
          sourceUrl = page.url;
        }
      }
      if (!media && text.trim().length < 20) {
        throw new AppError("Paste at least a sentence of vacancy details or provide a supported source URL.");
      }
    }

    const result = await extractOpportunities(text, media);
    const isDemo = /\b(fictional|illustrative|sample (vacancy|text|job))\b/i.test(text);

    if (auth) {
      let inserted: Lead[] = [];
      if (result.opportunities.length) {
        const { data, error } = await auth.supabase
          .from("leads")
          .insert(
            result.opportunities.map((o) => ({
              user_id: auth.user.id,
              title: o.title,
              company: o.company,
              location: o.location,
              work_mode: o.workMode,
              eligible_countries: o.eligibleCountries,
              description: o.description,
              required_skills: o.requiredSkills,
              preferred_skills: o.preferredSkills,
              salary: o.salary,
              deadline: o.deadline,
              application_type: o.applicationType,
              application_destination: o.applicationDestination,
              subject_line: o.subjectLine,
              required_documents: o.requiredDocuments,
              instructions: o.instructions,
              evidence: o.evidence as unknown as NonNullable<Json>,
              questions: o.questions,
              source_url: sourceUrl,
              source_label: sourceLabel,
              media_path: mediaPath,
              raw_text: media
                ? "Media content is stored privately in your workspace bucket."
                : text.slice(0, 50000),
              status: "needs_review",
              warnings: result.warnings,
              is_demo: isDemo,
            })),
          )
          .select("*");
        if (error) throw new AppError(error.message, 400);
        inserted = (data || []).map(rowToLead);
      }
      return NextResponse.json({ leads: inserted, warnings: result.warnings, mode: result.mode });
    }

    const leads: Lead[] = result.opportunities.map((o) => ({
      ...o,
      id: crypto.randomUUID(),
      sourceUrl,
      sourceLabel,
      createdAt: new Date().toISOString(),
      rawText: media
        ? "Media content is not retained. Review the original upload or source URL."
        : text.slice(0, 50000),
      status: "needs_review",
      warnings: result.warnings,
      isDemo,
    }));
    updateWorkspace(id, (w) => ({ ...w, leads: [...leads, ...w.leads].slice(0, 100) }));
    return NextResponse.json({ leads, warnings: result.warnings, mode: result.mode });
  } catch (e) {
    return failure(e);
  }
}

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    const input = z.object({ id: z.string(), opportunity: opportunitySchema }).parse(await readJson(req));

    const auth = await getAuthenticatedSupabase();
    if (auth) {
      if (input.opportunity.applicationDestination && input.opportunity.applicationType === "external_form") {
        cleanSourceUrl(input.opportunity.applicationDestination);
      }
      const { data, error } = await auth.supabase.rpc("publish_lead", {
        lead_id: input.id,
        opportunity: input.opportunity as unknown as Json,
      });
      if (error || !data?.length) {
        throw new AppError(error?.message || "This opportunity was not found in your workspace.", 400);
      }
      const { workspace } = await readServerSupabaseWorkspace(auth.supabase, auth.user.id);
      return NextResponse.json({ workspace, job: rowToJob(data[0] as Tables<"jobs">) });
    }

    const id = await workspaceId();
    let publishedJob;
    const workspace = updateWorkspace(id, (w) => {
      const lead = w.leads.find((l) => l.id === input.id);
      if (!lead) throw new AppError("This opportunity was not found in your workspace.", 404);
      const updated = { ...lead, ...input.opportunity, status: "published" as const };
      if (!updated.title.trim() || !updated.company.trim()) {
        throw new AppError("Add a job title and employer before saving.");
      }
      if (
        updated.deadline &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(updated.deadline) || !Number.isFinite(Date.parse(updated.deadline)))
      ) {
        throw new AppError("Enter a valid deadline or leave it blank.");
      }
      if (updated.applicationDestination) {
        if (updated.applicationType === "external_form") cleanSourceUrl(updated.applicationDestination);
        if (
          updated.applicationType === "email" &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updated.applicationDestination)
        ) {
          throw new AppError("Check the application email address.");
        }
      }
      publishedJob = leadToJob(updated);
      w.leads = w.leads.map((l) => (l.id === lead.id ? updated : l));
      w.jobs = [publishedJob, ...w.jobs.filter((j) => j.id !== publishedJob!.id)];
      return w;
    });
    return NextResponse.json({ workspace, job: publishedJob });
  } catch (e) {
    return failure(e);
  }
}
