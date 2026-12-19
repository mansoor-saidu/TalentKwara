import { cookies } from "next/headers";
import { parseSharedJob, type SharedJobDraft } from "../shared-job";
export const SHARED_JOB_COOKIE = "tk_shared_job";
export function encodeSharedJobDraft(draft: SharedJobDraft): string {
  const compact = { ...draft, text: draft.text.slice(0, 1500) };
  while (Buffer.byteLength(JSON.stringify(compact)) > 2600 && compact.text.length) compact.text = compact.text.slice(0, -100);
  return Buffer.from(JSON.stringify(compact)).toString("base64url");
}
export async function readSharedJobDraft(): Promise<SharedJobDraft | null> {
  const value = (await cookies()).get(SHARED_JOB_COOKIE)?.value;
  if (!value) return null;
  try { return parseSharedJob(JSON.parse(Buffer.from(value, "base64url").toString("utf8"))); } catch { return null; }
}
