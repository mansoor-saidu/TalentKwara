import { expect, it } from "vitest";
import { calculateWorkspaceStats } from "./stats";
import { emptyProfile, type Workspace } from "../schemas";
it("counts recorded outcomes and labels time as an estimate", () => {
  const w: Workspace = { profile: emptyProfile, jobs: [], leads: [], applications: [
    { jobId: "a", status: "applied", notes: "", updatedAt: "2026-01-01" },
    { jobId: "b", status: "interview", notes: "", updatedAt: "2026-01-02" },
    { jobId: "c", status: "archived", notes: "", updatedAt: "2026-01-03" },
  ], cvExports: [{ id: "1", createdAt: "2026-01-04", jobId: null, label: "General", profile: emptyProfile }] };
  expect(calculateWorkspaceStats(w)).toMatchObject({ totalCvExports: 1, totalApplications: 2, interviews: 1, offers: 0, estimatedHoursSaved: 3, estimatedInterviewRate: 50 });
});
