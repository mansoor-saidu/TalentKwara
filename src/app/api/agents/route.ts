import { NextResponse } from "next/server";
import { z } from "zod";
import { runAgent } from "@/lib/agents/orchestrator";
import { deleteAgentTasks, readAgentTasks, readWorkspace, saveAgentTask, workspaceId } from "@/lib/server/store";
import { getAuthenticatedSupabase, readServerSupabaseWorkspace } from "@/lib/server/supabase-workspace";
import { assertSameOrigin, failure, rateLimit, readJson } from "@/lib/server/http";
import { demoJobs } from "@/lib/demo";
export const runtime = "nodejs";
export async function GET() {
  try { const auth = await getAuthenticatedSupabase(); const id = auth?.user.id || await workspaceId(); const history = readAgentTasks(id); return NextResponse.json({ history, activeTasks: history.filter(t => t.status === "running").length }, { headers: { "Cache-Control": "private, no-store" } }); }
  catch (e) { return failure(e); }
}
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const input = z.object({ type: z.enum(["cv_parser", "job_matcher", "interview_preparer", "skill_analyst", "learning_recommender"]), input: z.object({ text: z.string().max(60000).optional(), jobId: z.string().max(150).optional(), skill: z.string().max(100).optional() }) }).parse(await readJson(req));
    const auth = await getAuthenticatedSupabase(); const id = auth?.user.id || await workspaceId(); rateLimit(`${id}:agents`, 8);
    const data = auth ? await readServerSupabaseWorkspace(auth.supabase, id) : { workspace: readWorkspace(id), sampleJobs: demoJobs };
    const task = await runAgent(input.type, data.workspace, [...data.sampleJobs, ...data.workspace.jobs], input.input, t => saveAgentTask(id, t));
    return NextResponse.json(task, { status: task.status === "failed" ? 422 : 200, headers: { "Cache-Control": "private, no-store" } });
  } catch (e) { return failure(e); }
}

export async function DELETE(req: Request) {
  try { assertSameOrigin(req); const auth = await getAuthenticatedSupabase(); deleteAgentTasks(auth?.user.id || await workspaceId()); return NextResponse.json({ ok: true }); }
  catch (e) { return failure(e); }
}
