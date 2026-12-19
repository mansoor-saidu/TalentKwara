import { NextResponse } from "next/server";
import { parseSharedJob } from "@/lib/shared-job";
import { encodeSharedJobDraft, SHARED_JOB_COOKIE } from "@/lib/server/shared-job";

export const runtime = "nodejs";
async function receive(req: Request, input: { title?: unknown; text?: unknown; url?: unknown }) {
  const draft = parseSharedJob(input);
  const response = new NextResponse(null, { status: 303, headers: { Location: draft.url || draft.text ? "/post-job?shared=1" : "/post-job" } });
  if (draft.url || draft.text) response.cookies.set(SHARED_JOB_COOKIE, encodeSharedJobDraft(draft), { httpOnly: true, secure: process.env.NODE_ENV === "production" || new URL(req.url).protocol === "https:", sameSite: "lax", maxAge: 600, path: "/" });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") || 0) > 60000) return NextResponse.json({ error: "Share a shorter job post or its original link." }, { status: 413 });
  try {
    const data = await req.formData();
    return receive(req, { title: data.get("title"), text: data.get("text"), url: data.get("url") });
  } catch { return NextResponse.json({ error: "Share a job link or text." }, { status: 400 }); }
}
export async function GET(req: Request) { return receive(req, Object.fromEntries(new URL(req.url).searchParams)); }
