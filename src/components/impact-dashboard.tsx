import { BriefcaseBusiness, Clock3, FileText, MessagesSquare } from "lucide-react";
import { calculateWorkspaceStats } from "@/lib/impact/stats";
import type { Workspace } from "@/lib/schemas";
export function ImpactDashboard({ workspace }: { workspace: Workspace }) {
  const stats = calculateWorkspaceStats(workspace);
  const items = [
    { label: "CV exports on record", value: stats.totalCvExports, icon: FileText },
    { label: "Active tracked roles", value: stats.totalApplications, icon: BriefcaseBusiness },
    { label: "Estimated hours saved", value: stats.estimatedHoursSaved, icon: Clock3 },
    { label: "Interviews recorded", value: stats.interviews, icon: MessagesSquare },
  ];
  return <section className="panel impact-dashboard" aria-label="Your activity and impact"><div className="section-heading"><div><h2>Your progress</h2><p>Based on actions recorded in this workspace.</p></div></div><div className="impact-grid">{items.map(({ label, value, icon: Icon }) => <div className="impact-metric" key={label}><Icon size={19} aria-hidden="true" /><strong>{value}</strong><span>{label}</span></div>)}</div><p className="muted">Time saved is an estimate: 2 hours per recorded CV export and 30 minutes per active tracked role. It is not measured time. Offers recorded: {stats.offers}. {stats.estimatedInterviewRate === null ? "Interview rate appears after you record an application as submitted." : `Recorded interview rate: ${stats.estimatedInterviewRate}%.`}</p></section>;
}
