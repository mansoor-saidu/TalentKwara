import { describe, expect, it } from "vitest";
import { demoJobs, sampleProfile } from "./demo";
import { emptyProfile } from "./schemas";
import { canonical, matchJob, rankJobs } from "./matching";
describe("evidence-based matching", () => {
  it("gives no skill credit before candidate confirmation", () => {
    const m = matchJob({ ...sampleProfile, confirmed: false }, demoJobs[0]);
    expect(m.score).toBe(0); expect(m.matched).toEqual([]);
  });
  it("does not infer work eligibility from remote", () => {
    expect(matchJob(sampleProfile, demoJobs.find(j => j.id === "sample-us")!).eligibility).toBe("ineligible");
    expect(matchJob(sampleProfile, { ...demoJobs[1], eligibleCountries: [] }).eligibility).toBe("needs_clarification");
  });
  it("recognizes controlled aliases without equating unrelated skills", () => {
    expect(canonical("MS Excel")).toBe("microsoft excel");
    expect(matchJob({ ...sampleProfile, skills: ["MS Excel"] }, demoJobs[1]).matched).toEqual(["Microsoft Excel"]);
    expect(matchJob({ ...sampleProfile, skills: ["social media"] }, demoJobs[0]).matched).toEqual([]);
  });
  it("excludes expired listings regardless of skill fit", () => {
    expect(matchJob(sampleProfile, { ...demoJobs[0], deadline: "2024-01-01" }).eligibility).toBe("ineligible");
  });
  it("does not award a perfect score to a listing with no requirements", () => {
    const m = matchJob(sampleProfile, { ...demoJobs[0], requiredSkills: [], preferredSkills: [], taskKeywords: [] });
    expect(m.score).toBe(0); expect(m.eligibility).toBe("needs_clarification");
  });
  it("ranks supported roles above unrelated technical work", () => {
    const ranked = rankJobs(sampleProfile, demoJobs);
    expect(ranked[0].score).toBeGreaterThan(ranked.find(m => m.job.id === "sample-dev")!.score);
    expect(ranked.at(-1)?.eligibility).toBe("ineligible");
    expect(rankJobs(sampleProfile, demoJobs).map(m => m.score)).toEqual(ranked.map(m => m.score));
  });
  it("keeps empty-profile scores at zero", () => expect(rankJobs(emptyProfile, demoJobs).every(m => m.score === 0)).toBe(true));
});
