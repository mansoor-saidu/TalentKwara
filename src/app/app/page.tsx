import { TalentWorkspace } from "@/components/workspace";
import { conversationFlowSchema, type ConversationFlow } from "@/lib/schemas";

export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ flow?: string; job?: string }>;
}) {
  const params = await searchParams;
  const parsedFlow = conversationFlowSchema.safeParse(params.flow);
  const initialFlow: ConversationFlow | undefined = parsedFlow.success ? parsedFlow.data : undefined;
  const initialJobId = typeof params.job === "string" ? params.job : undefined;

  return <TalentWorkspace initialFlow={initialFlow} initialJobId={initialJobId} />;
}
