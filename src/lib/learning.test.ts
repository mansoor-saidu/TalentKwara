import { describe, expect, it } from "vitest";
import { learningResourceUrl, learningShortcuts, learningSkills } from "./learning";
import { demoJobs, sampleProfile } from "./demo";
describe("job-specific learning", () => {
  it("prioritizes missing required skills, then preferred gaps, without duplicating aliases", () => {
    const job = { ...demoJobs[0], requiredSkills: ["Canva", "Figma", "MS Excel"], preferredSkills: ["Microsoft Excel", "Copywriting"] };
    expect(learningSkills(sampleProfile, job)).toEqual(["Figma", "Copywriting", "Canva", "MS Excel"]);
  });
  it("does not assume an unconfirmed skill is already known", () => {
    expect(learningSkills({ ...sampleProfile, confirmed: false }, demoJobs[0])[0]).toBe("Canva");
  });
  it("accepts only direct YouTube videos and Udemy course pages", () => {
    expect(learningResourceUrl("https://youtu.be/abcdefghijk?tracking=1")?.url).toBe("https://www.youtube.com/watch?v=abcdefghijk");
    expect(learningResourceUrl("https://www.udemy.com/course/excel-basics/?couponCode=TEST")?.url).toBe("https://www.udemy.com/course/excel-basics/");
    for (const url of ["javascript:alert(1)", "https://youtube.com.evil.example/watch?v=abcdefghijk", "https://www.udemy.com/courses/search/?q=excel", "https://user:pass@youtube.com/watch?v=abcdefghijk", "https://www.youtube.com/results?search_query=excel"]) expect(learningResourceUrl(url)).toBeNull();
  });
  it("encodes the selected skill into honest platform search shortcuts", () => {
    const links = learningShortcuts("C++ & Excel");
    expect(new URL(links[0].url).searchParams.get("search_query")).toContain("C++ & Excel");
    expect(new URL(links[1].url).searchParams.get("q")).toBe("C++ & Excel");
  });
});
