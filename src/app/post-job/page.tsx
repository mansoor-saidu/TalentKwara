import type { Metadata } from "next";
import { readSharedJobDraft } from "@/lib/server/shared-job";
import { JourneyPage } from "../_home/journey-page";

export const metadata: Metadata = {
  title: "Share a job link | TalentKwara",
  description: "Import a public job link, review the vacancy details, and save it without creating an account.",
};

export default async function PostJobPage({ searchParams }: { searchParams: Promise<{ shared?: string }> }) {
  const params = await searchParams;
  const shared = params.shared === "1" ? await readSharedJobDraft() : null;
  return <JourneyPage journey="post" initialImportUrl={shared?.url} initialImportText={shared?.text || shared?.title} />;
}
