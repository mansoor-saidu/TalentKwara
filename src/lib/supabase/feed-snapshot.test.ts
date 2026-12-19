import { describe, expect, it, vi } from "vitest";
import { demoJobs } from "../demo";
import { ensurePrivateFeedJob } from "./workspace-client";

const user = "11111111-1111-4111-8111-111111111111";
const fixture = { ...demoJobs[0], id: "lever:original-id", provider: "lever" as const, sourceLabel: "Lever", isDemo: false, sourceUrl: "https://jobs.lever.co/example/original-id" };
function client() {
  const upsert = vi.fn((row: Record<string, unknown>) => ({ select: () => ({ single: async () => ({ data: row, error: null }) }) }));
  return { supabase: { from: vi.fn(() => ({ upsert })) } as unknown as Parameters<typeof ensurePrivateFeedJob>[0], upsert };
}
describe("private feed snapshots", () => {
  it("uses stable DB-safe ids, candidate ownership, bounded fields and retained provider", async () => {
    const { supabase, upsert } = client();
    const saved = await ensurePrivateFeedJob(supabase, user, { ...fixture, title: "T".repeat(220), salary: "N".repeat(350) });
    const again = await ensurePrivateFeedJob(supabase, user, fixture);
    expect(saved.id).toMatch(/^[a-z0-9][a-z0-9-]{2,150}$/);
    expect(saved.id).toBe(again.id);
    expect(saved.provider).toBe("lever");
    expect(upsert.mock.calls[0][0]).toMatchObject({ owner_id: user, review_status: "candidate_reviewed", is_demo: false });
    expect(saved.title).toHaveLength(200);
    expect(saved.salary).toHaveLength(300);
    const other = await ensurePrivateFeedJob(supabase, "22222222-2222-4222-8222-222222222222", fixture);
    expect(other.id).not.toBe(saved.id);
  });
  it("leaves existing non-feed jobs intact and rejects invalid feed sources", async () => {
    const { supabase, upsert } = client();
    expect(await ensurePrivateFeedJob(supabase, user, demoJobs[0])).toBe(demoJobs[0]);
    expect(upsert).not.toHaveBeenCalled();
    await expect(ensurePrivateFeedJob(supabase, user, { ...fixture, sourceUrl: "http://example.com" })).rejects.toThrow("invalid source");
  });
});
