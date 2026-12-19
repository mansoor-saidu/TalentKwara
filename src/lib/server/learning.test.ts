import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("./ai", () => ({ settings: vi.fn(() => ({ ai: "local" })), structuredAI: vi.fn() }));
import { settings, structuredAI } from "./ai";
import { findLearningResources } from "./learning";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); vi.mocked(settings).mockReturnValue({ ai: "local", x: false, video: false, search: false }); });
describe("grounded learning discovery", () => {
  it("returns labelled shortcuts without fabricating courses when search is not configured", async () => {
    vi.stubEnv("TAVILY_API_KEY", ""); const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    const result = await findLearningResources("Figma", "Designer");
    expect(result.mode).toBe("shortcuts"); expect(result.resources).toEqual([]); expect(result.shortcuts).toHaveLength(2); expect(fetch).not.toHaveBeenCalled();
  });
  it("keeps successful platform results when the other platform fails", async () => {
    vi.stubEnv("TAVILY_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      const request = JSON.parse(init.body);
      if (request.include_domains[0] === "udemy.com") return new Response("unavailable", { status: 503 });
      return Response.json({ results: [{ title: "Figma basics", url: "https://youtube.com/watch?v=abcdefghijk", content: "An introduction to frames and components." }, { title: "Not a video", url: "https://unrelated.example/course", content: "Other source" }] });
    }));
    const result = await findLearningResources("Figma", "Designer");
    expect(result.mode).toBe("search_results"); expect(result.resources).toHaveLength(1); expect(result.resources[0].platform).toBe("YouTube"); expect(result.notices.join(" ")).toContain("Udemy search is unavailable");
  });
  it("does not let AI invent a resource or replace retrieved URLs", async () => {
    vi.stubEnv("TAVILY_API_KEY", "test-key");
    vi.mocked(settings).mockReturnValue({ ai: "gemini", x: false, video: true, search: true });
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      const platform = JSON.parse(init.body).include_domains[0];
      return Response.json({ results: platform === "youtube.com" ? [{ title: "Excel basics", url: "https://youtube.com/watch?v=abcdefghijk", content: "Learn Excel formulas." }] : [] });
    }));
    vi.mocked(structuredAI).mockResolvedValue({ picks: [{ id: "invented-resource", reason: "Fake recommendation" }] });
    const result = await findLearningResources("Microsoft Excel", "Admin assistant");
    expect(result.mode).toBe("search_results"); expect(result.resources[0].title).toBe("Excel basics"); expect(result.resources[0].url).toBe("https://www.youtube.com/watch?v=abcdefghijk");
  });
  it("applies AI explanations only to supplied resource IDs", async () => {
    vi.stubEnv("TAVILY_API_KEY", "test-key");
    vi.mocked(settings).mockReturnValue({ ai: "gemini", x: false, video: true, search: true });
    const url = "https://www.udemy.com/course/figma-basics/";
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => Response.json({ results: JSON.parse(init.body).include_domains[0] === "udemy.com" ? [{ title: "Figma basics", url, content: "Frames and components for beginners." }] : [] })));
    vi.mocked(structuredAI).mockResolvedValue({ picks: [{ id: `udemy-${encodeURIComponent(url)}`, reason: "The excerpt covers frames and components." }] });
    const result = await findLearningResources("Figma", "Designer");
    expect(result.mode).toBe("ai_ranked"); expect(result.resources[0].reason).toContain("frames and components"); expect(result.resources[0].url).toBe(url);
  });
});
