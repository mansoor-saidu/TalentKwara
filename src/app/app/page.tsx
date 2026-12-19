import { TalentWorkspace } from "@/components/workspace";
import { conversationFlowSchema, type ConversationFlow } from "@/lib/schemas";
import { readSharedJobDraft } from "@/lib/server/shared-job";
import { getAuthenticatedSupabase } from "@/lib/server/supabase-workspace";
import { readLiveJobFeeds } from "@/lib/server/job-feeds";
import { redirect } from "next/navigation";

export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ flow?: string; job?: string; shared?: string }>;
}) {
  const params = await searchParams;
  const auth = await getAuthenticatedSupabase();
  if (!auth) {
    if (params.shared === "1") redirect("/login?next=%2Fapp%3Fshared%3D1");
    if (params.flow === "tailor" || params.flow === "profile") redirect("/upload-resume");
    if (params.flow === "learn") redirect("/close-skill-gap");
    if (params.flow === "import") redirect("/post-job");
    redirect("/login");
  }
  const parsedFlow = conversationFlowSchema.safeParse(params.flow);
  const initialFlow: ConversationFlow | undefined = parsedFlow.success ? parsedFlow.data : undefined;
  const initialJobId = typeof params.job === "string" ? params.job : undefined;
  const shared = params.shared === "1" ? await readSharedJobDraft() : null;

  const live = await readLiveJobFeeds();
  return <TalentWorkspace initialFlow={initialFlow} initialJobId={initialJobId} liveJobs={live.jobs} sharedDraft={shared} />;
}
