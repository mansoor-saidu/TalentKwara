import { expect, it } from "vitest";
import { generateLinkedInProfile } from "./linkedin";
import { generateCoverLetter } from "./cover-letter";
import { emptyProfile } from "../schemas";
import { demoJobs } from "../demo";
it("exports only profile facts supplied by the candidate", () => {
  const p = { ...emptyProfile, name: "Amina", skills: ["Microsoft Excel"], experience: [], confirmed: true };
  expect(generateLinkedInProfile(p)).toContain("Microsoft Excel");
  const letter = generateCoverLetter(p, demoJobs[0]);
  expect(letter).toContain("Amina");
  expect(letter).not.toMatch(/increased|optimized|92%/i);
});
