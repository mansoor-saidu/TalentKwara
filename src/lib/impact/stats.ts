import type { Application, Workspace } from "../schemas";

export type WorkspaceStats = {
  totalCvExports: number;
  totalApplications: number;
  interviews: number;
  offers: number;
  estimatedHoursSaved: number;
  estimatedInterviewRate: number | null;
  lastCvExport: string | null;
  lastApplication: string | null;
};

export function calculateInterviewRate(applications: Application[]): number | null {
  const submitted = applications.filter(a => ["applied", "interview", "offer"].includes(a.status));
  if (!submitted.length) return null;
  return Math.round(submitted.filter(a => ["interview", "offer"].includes(a.status)).length / submitted.length * 100);
}

export function calculateWorkspaceStats(workspace: Workspace): WorkspaceStats {
  const applications = workspace.applications.filter(a => a.status !== "archived");
  const exports = workspace.cvExports || [];
  return {
    totalCvExports: exports.length,
    totalApplications: applications.length,
    interviews: applications.filter(a => a.status === "interview").length,
    offers: applications.filter(a => a.status === "offer").length,
    estimatedHoursSaved: Math.round((exports.length * 2 + applications.length * 0.5) * 10) / 10,
    estimatedInterviewRate: calculateInterviewRate(applications),
    lastCvExport: exports.map(e => e.createdAt).sort().at(-1) || null,
    lastApplication: applications.map(a => a.updatedAt || "").sort().at(-1) || null,
  };
}
