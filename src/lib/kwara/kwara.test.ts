import { expect, it } from "vitest";
import { extractKwaraSkills, translateKwaraSkill } from "./skills";
import { formalizeExperience } from "./experience";
import { categorizeKwaraJob } from "./jobs";
it("maps explicit local phrases without inventing unrelated skills", () => {
  expect(translateKwaraSkill("stock counting")).toBe("Stock management");
  expect(extractKwaraSkills("I do stock counting in the family shop.")).toEqual(["Stock management", "Retail experience"]);
  expect(extractKwaraSkills("I am hardworking.")).toEqual([]);
});
it("only suggests experience supported by described activities", () => {
  expect(formalizeExperience("I tracked stock in my family shop.")).toMatchObject([{ skills: ["Stock management"] }]);
  expect(formalizeExperience("I am ambitious.")).toEqual([]);
  expect(categorizeKwaraJob("Sales Assistant", "Offa")).toBe("Retail & Sales");
});
