import { describe, expect, it } from "vitest";
import { tailorProfile } from "./cv";
import { demoJobs, sampleProfile } from "./demo";
describe("truthful CV tailoring", () => {
  it("reorders content without adding or changing factual claims", () => {
    const original = structuredClone(sampleProfile);
    const tailored = tailorProfile(sampleProfile, demoJobs[1]);
    expect([...tailored.skills].sort()).toEqual([...original.skills].sort());
    expect(tailored.summary).toBe(original.summary);
    expect(tailored.experience.flatMap(e => e.bullets).sort()).toEqual(original.experience.flatMap(e => e.bullets).sort());
    expect(sampleProfile).toEqual(original);
  });
});
