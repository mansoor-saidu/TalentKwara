import { NextResponse } from "next/server";
import { parseSharedJob, resolveShareDestination } from "@/lib/shared-job";
import { encodeSharedJobDraft, SHARED_JOB_COOKIE } from "@/lib/server/shared-job";

export const runtime = "nodejs";
async function receive(req: Request, input: { title?: unknown; text?: unknown; url?: unknown; to?: unknown }) {
  const draft = parseSharedJob(input);
  const hasDraft = Boolean(draft.url || draft.text);
  const response = new NextResponse(null, { status: 303, headers: { Location: resolveShareDestination(draft, input.to) } });
  if (hasDraft) response.cookies.set(SHARED_JOB_COOKIE, encodeSharedJobDraft(draft), { httpOnly: true, secure: process.env.NODE_ENV === "production" || new URL(req.url).protocol === "https:", sameSite: "lax", maxAge: 600, path: "/" });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") || 0) > 60000) return NextResponse.json({ error: "Share a shorter job post or its original link." }, { status: 413 });
  try {
    const data = await req.formData();
    const queryTo = new URL(req.url).searchParams.get("to");
    return receive(req, { title: data.get("title"), text: data.get("text"), url: data.get("url"), to: data.get("to") || queryTo });
  } catch { return NextResponse.json({ error: "Share a job link or text." }, { status: 400 }); }
}
export async function GET(req: Request) { return receive(req, Object.fromEntries(new URL(req.url).searchParams)); }
