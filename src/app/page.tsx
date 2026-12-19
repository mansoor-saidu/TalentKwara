import "./_home/home.css";
import "./_home/landing.css";
import "./_home/redesign.css";
import "@/components/career-micro-icon.css";
import { HomePage } from "@/components/home-page";
import { readServerSharedJobs } from "@/lib/server/supabase-workspace";

export default async function Home() {
  const jobs = await readServerSharedJobs();
  return <HomePage initialJobs={jobs} />;
}
