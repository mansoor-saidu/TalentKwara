import "./home.css";
import "./landing.css";
import "./redesign.css";
import { HomePage, type CareerJourney } from "@/components/home-page";
import { readServerSharedJobs } from "@/lib/server/supabase-workspace";

import { readLiveJobFeeds } from "@/lib/server/job-feeds";

export async function JourneyPage({ journey, initialImportUrl, initialImportText, initialJobId }: { journey: CareerJourney; initialImportUrl?: string; initialImportText?: string; initialJobId?: string }) {
  const [shared, live] = await Promise.all([readServerSharedJobs(), readLiveJobFeeds()]);
  const selected = initialJobId ? live.jobs.find(job => job.id === initialJobId) : undefined;
  const jobs = [...shared.filter(job => !job.isDemo), ...(selected ? [selected] : []), ...live.jobs.slice(0, 15)].filter((job, index, all) => all.findIndex(item => item.id === job.id) === index);
  return <HomePage initialJobs={jobs} journey={journey} initialImportUrl={initialImportUrl} initialImportText={initialImportText} initialJobId={initialJobId} />;
}
