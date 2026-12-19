import { NextResponse } from "next/server";
import { ZodError } from "zod";
export class AppError extends Error { constructor(message: string, public status = 400, public code = "REQUEST_FAILED") { super(message); } }
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin) {
    let parsed: URL; try { parsed = new URL(origin); } catch { throw new AppError("Invalid request origin.", 403); }
    // Next's internal URL can use localhost while the browser uses 127.0.0.1.
    // The browser-supplied Origin must match its HTTP Host, not that internal URL.
    if (parsed.host !== req.headers.get("host") || !["http:", "https:"].includes(parsed.protocol)) throw new AppError("This request must come from your TalentKwara workspace.", 403);
  }
}
export async function readJson(req: Request, max = 150_000) {
  const text = await req.text();
  if (text.length > max) throw new AppError("This input is too large. Please use a shorter document.", 413);
  try { return JSON.parse(text); } catch { throw new AppError("The request could not be read. Please try again."); }
}
export function failure(error: unknown) {
  if (error instanceof ZodError) return NextResponse.json({ error: "Some fields could not be validated. Review the input and try again.", code: "VALIDATION_ERROR", details: error.issues.map(i => ({ path: i.path.join("."), message: i.message })) }, { status: 400 });
  if (error instanceof AppError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  return NextResponse.json({ error: "Something went wrong while processing this request. Your saved work is unchanged. Please try again.", code: "INTERNAL_ERROR" }, { status: 500 });
}
const limits = new Map<string, { count: number; reset: number }>();
export function rateLimit(key: string, max = 15) {
  const now = Date.now();
  if (limits.size > 10000) for (const [k, v] of limits) if (v.reset < now) limits.delete(k);
  const entry = limits.get(key);
  if (!entry || entry.reset < now) { limits.set(key, { count: 1, reset: now + 60000 }); return; }
  if (++entry.count > max) throw new AppError("Please wait a minute before trying again.", 429, "RATE_LIMITED");
}
