import type { Metadata } from "next";
import "../_home/home.css";
import "../_home/landing.css";
import "../_home/redesign.css";
import { HomePage } from "@/components/home-page";
import { readServerSharedJobs } from "@/lib/server/supabase-workspace";
import { readLiveJobFeeds } from "@/lib/server/job-feeds";

export const metadata: Metadata = {
  title: "Find jobs | TalentKwara",
  description: "Browse job opportunities, search by role or skill, and review sources without creating an account.",
};

export default async function JobsPage() {
  const [shared, live] = await Promise.all([readServerSharedJobs(), readLiveJobFeeds()]);
  const jobs = [...shared.filter(job => !job.isDemo), ...live.jobs];
  return <HomePage initialJobs={jobs} jobsPage feedSources={live.sources} />;
}
