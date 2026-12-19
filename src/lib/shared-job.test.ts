import { describe, expect, it } from "vitest";
import { parseSharedJob } from "./shared-job";
describe("shared job intake", () => {
  it("extracts Android text links and removes tracking parameters", () => {
    expect(parseSharedJob({ text: "A role https://jobs.example/one?utm_source=linkedin&role=1#apply" }).url).toBe("https://jobs.example/one?role=1");
  });
  it("accepts text only and never promotes unsafe URL schemes", () => {
    expect(parseSharedJob({ text: "Hiring in Ilorin" }).text).toBe("Hiring in Ilorin");
    expect(parseSharedJob({ url: "javascript:alert(1)" }).url).toBe("");
    expect(parseSharedJob({ url: "https://user:secret@example.com" }).url).toBe("");
  });
  it("caps source input and preserves explicit URL over text", () => {
    expect(parseSharedJob({ text: "x".repeat(60000) }).text.length).toBe(50000);
    expect(parseSharedJob({ url: "https://example.com/job", text: "https://other.example/job" }).url).toBe("https://example.com/job");
  });
});
