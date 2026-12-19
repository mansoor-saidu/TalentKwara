import { describe, expect, it } from "vitest";
import { careerTargetJob, careerTargetSchema } from "./career-target";
import { tailorProfile } from "./cv";
import { emptyProfile } from "./schemas";

describe("candidate-entered CV target", () => {
  it("rejects a role without any usable skill requirements", () => {
    expect(careerTargetSchema.safeParse({ role: "Support", skills: [] }).success).toBe(false);
    expect(careerTargetSchema.safeParse({ role: "Support", skills: [" "] }).success).toBe(false);
  });
  it("creates a private tailoring brief without inventing a vacancy or application address", () => {
    const target = careerTargetJob({ role: "Customer support", skills: ["Customer service"] });
    expect(target.status).toBe("unknown");
    expect(target.sourceUrl).toBeNull();
    expect(target.applicationDestination).toBeNull();
    expect(target.company).toBe("Your target role");
  });
  it("moves relevant evidence first without adding achievements or skills", () => {
    const profile = { ...emptyProfile, name: "Test Candidate", confirmed: true, skills: ["Canva", "Customer service"], experience: [{ id: "test", title: "Shop helper", organization: "Family shop", dates: "2025", bullets: ["Made flyers in Canva.", "Answered customer service questions."] }] };
    const result = tailorProfile(profile, careerTargetJob({ role: "Support", skills: ["Customer service", "Zendesk"] }));
    expect(result.skills).toEqual(["Customer service", "Canva"]);
    expect(result.skills).not.toContain("Zendesk");
    expect(result.experience[0].bullets[0]).toBe("Answered customer service questions.");
    expect([...result.experience[0].bullets].sort()).toEqual([...profile.experience[0].bullets].sort());
    expect(profile.skills[0]).toBe("Canva");
  });
});
