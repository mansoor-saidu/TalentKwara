import "./_home/home.css";
import { HomePage } from "@/components/home-page";
import { readServerSharedJobs } from "@/lib/server/supabase-workspace";

export default async function Home() {
  const jobs = await readServerSharedJobs();
  return <HomePage initialJobs={jobs} />;
}
