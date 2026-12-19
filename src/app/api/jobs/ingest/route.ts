import { POST as importOpportunity } from "../../opportunities/route";
import { parseSharedJob } from "@/lib/shared-job";
import { assertSameOrigin, failure, readJson } from "@/lib/server/http";

// Same-origin, cookie-scoped web/companion ingest; no public publishing.
// Native applications use the review handoff until per-user bearer auth is configured.
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const input = await readJson(req, 60000);
    const draft = parseSharedJob({ title: input.title, text: input.rawText || input.text, url: input.url });
    const headers = new Headers(req.headers);
    headers.set("content-type", "application/json");
    headers.delete("content-length");
    const invoke = (body: object) => importOpportunity(new Request(req.url, { method: "POST", headers, body: JSON.stringify(body) }));
    const response = await invoke(draft.url ? { url: draft.url } : { text: [draft.title, draft.text].filter(Boolean).join("\n") });
    // Login-walled/unsupported pages may still have useful shared announcement text.
    // Never retry authentication, deduplication, rate-limit or successful responses.
    if (draft.url && draft.text.length >= 20 && [400, 422, 502].includes(response.status)) {
      return invoke({ text: [draft.title, draft.text, `Original source: ${draft.url}`].filter(Boolean).join("\n") });
    }
    return response;
  } catch (error) { return failure(error); }
}
