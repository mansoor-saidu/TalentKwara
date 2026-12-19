import type { Metadata } from "next";
import { JourneyPage } from "../_home/journey-page";

export const metadata: Metadata = {
  title: "Upload resume | TalentKwara",
  description: "Review your existing CV, improve its wording, and prepare it for relevant jobs.",
};

export default async function UploadResumePage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const params = await searchParams;
  return <JourneyPage journey="upload" initialJobId={params.job} />;
}
