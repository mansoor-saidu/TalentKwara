import { describe, expect, it } from "vitest";
import { parseSharedJob, resolveShareDestination } from "./shared-job";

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
  it("routes Apple Share Sheet bookmark handoffs to /app?shared=1 and empty shares to /app#import", () => {
    const draft = parseSharedJob({ text: "https://jobs.example/role?utm_source=ios" });
    expect(resolveShareDestination(draft, "bookmarks")).toBe("/app?shared=1");
    expect(resolveShareDestination(parseSharedJob({}), "bookmarks")).toBe("/app#import");
  });
  it("keeps default OS shares routed to /post-job", () => {
    const draft = parseSharedJob({ url: "https://jobs.example/open" });
    expect(resolveShareDestination(draft)).toBe("/post-job?shared=1");
    expect(resolveShareDestination(parseSharedJob({}))).toBe("/post-job");
  });
});
