import { NextResponse } from "next/server";
import { calculateWorkspaceStats } from "@/lib/impact/stats";
import { failure } from "@/lib/server/http";
import { readWorkspace, workspaceId } from "@/lib/server/store";
import { getAuthenticatedSupabase, readServerSupabaseWorkspace } from "@/lib/server/supabase-workspace";
export const runtime = "nodejs";
export async function GET() {
  try {
    const auth = await getAuthenticatedSupabase();
    const workspace = auth ? (await readServerSupabaseWorkspace(auth.supabase, auth.user.id)).workspace : readWorkspace(await workspaceId());
    return NextResponse.json(calculateWorkspaceStats(workspace), { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) { return failure(e); }
}
