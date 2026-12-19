import { describe, expect, it } from "vitest";
import { nigeriaEligible, normalizeAshby, normalizeLever, normalizeRemotive } from "./job-feeds";

const checked = "2026-12-19T10:00:00.000Z";
describe("public job feed eligibility", () => {
  it("does not treat remote as worldwide, or ignore Nigeria exclusions", () => {
    expect(nigeriaEligible("Remote, United States")).toBe(false);
    expect(nigeriaEligible("Worldwide excluding Nigeria")).toBe(false);
    expect(nigeriaEligible("Remote")).toBe(false);
    expect(nigeriaEligible("Lagos, Nigeria")).toBe(true);
    expect(nigeriaEligible("Worldwide")).toBe(true);
  });
  it("keeps employer salary currency and period and never invents missing salary", () => {
    const row = { id: "one", title: "Account Executive", jobUrl: "https://jobs.ashbyhq.com/example/one", location: "Nigeria", isListed: true, compensation: { summaryComponents: [{ compensationType: "Salary", minValue: 3000, maxValue: 3000, currencyCode: "USD", interval: "1 MONTH" }] } };
    expect(normalizeAshby(row, "Example", checked)?.salary).toBe("USD 3,000 (1 MONTH)");
    expect(normalizeAshby({ ...row, compensation: undefined }, "Example", checked)?.salary).toBe("");
    expect(normalizeAshby({ ...row, isListed: false }, "Example", checked)).toBeNull();
    expect(normalizeAshby({ ...row, location: "US Remote" }, "Example", checked)).toBeNull();
  });
  it("excludes talent pools and picks a Nigerian location from a multi-location employer role", () => {
    const row = { id: "two", text: "Support", hostedUrl: "https://jobs.lever.co/example/two", categories: { location: "London", allLocations: ["London", "Lagos, Nigeria"] }, descriptionPlain: "Help customers using Zendesk and Microsoft Excel" };
    expect(normalizeLever(row, "Example", checked)?.location).toBe("Lagos, Nigeria");
    expect(normalizeLever(row, "Example", checked)?.preferredSkills).toEqual(["Microsoft Excel", "Zendesk"]);
    expect(normalizeLever({ ...row, descriptionPlain: "This is not an active job opening." }, "Example", checked)).toBeNull();
  });
  it("preserves Remotive attribution URLs and rejects other source domains", () => {
    const row = { id: 3, title: "Designer", company_name: "Example", url: "https://remotive.com/remote-jobs/design/3", candidate_required_location: "Worldwide", description: "<p>Design products.</p>", salary: "$70,000 per year" };
    const job = normalizeRemotive(row, checked);
    expect(job?.sourceUrl).toBe(row.url);
    expect(job?.applicationDestination).toBe(row.url);
    expect(job?.description).toBe("Design products.");
    expect(job?.isDemo).toBe(false);
    expect(normalizeRemotive({ ...row, candidate_required_location: "USA" }, checked)).toBeNull();
    expect(normalizeRemotive({ ...row, url: "https://example.com" }, checked)).toBeNull();
  });
});
