import { NextResponse } from "next/server";
import { assertSameOrigin, AppError, failure, readJson, rateLimit } from "@/lib/server/http";
import { workspaceId } from "@/lib/server/store";
import { getAuthenticatedSupabase } from "@/lib/server/supabase-workspace";
import { extractDocument } from "@/lib/server/documents";
import { parseProfile } from "@/lib/server/profile";
import { settings } from "@/lib/server/ai";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const auth = await getAuthenticatedSupabase();
    const limiterKey = auth ? auth.user.id : await workspaceId();
    rateLimit(`${limiterKey}:parse`, 6);

    let text = "";
    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw new AppError("Choose a CV to upload.");
      if (file.size > 8 * 1024 * 1024) throw new AppError("Choose a CV smaller than 8 MB.", 413);

      if (auth) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80);
        const { error: uploadError } = await auth.supabase.storage
          .from("user-cvs")
          .upload(`${auth.user.id}/${crypto.randomUUID()}-${safeName}`, file, {
            upsert: false,
            contentType: file.type || "application/octet-stream",
          });
        if (uploadError) throw new AppError(`CV upload failed: ${uploadError.message}`, 502, "STORAGE_UPLOAD_FAILED");
      }

      try {
        text = await extractDocument(file);
      } catch (e) {
        if (
          e instanceof AppError &&
          e.code === "UNREADABLE_DOCUMENT" &&
          settings().ai === "gemini" &&
          file.name.toLowerCase().endsWith(".pdf")
        ) {
          return NextResponse.json(
            await parseProfile("Extract the facts from this CV document.", {
              mimeType: "application/pdf",
              data: Buffer.from(await file.arrayBuffer()).toString("base64"),
            }),
          );
        }
        throw e;
      }
    } else {
      const input = await readJson(req);
      text = typeof input.text === "string" ? input.text : "";
    }

    if (text.trim().length < 10) throw new AppError("Add a few details about your skills or experience first.");
    if (text.length > 60000) throw new AppError("This document is too long. Upload only your CV.", 413);

    return NextResponse.json(await parseProfile(text));
  } catch (e) {
    return failure(e);
  }
}
