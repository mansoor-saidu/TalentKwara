import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import type { Workspace } from "../schemas";
import { emptyProfile } from "../schemas";

let database: DatabaseSync | undefined;
function db() {
  if (!database) {
    const path = resolve(process.env.DATABASE_PATH || "./data/talentkwara.sqlite");
    mkdirSync(dirname(path), { recursive: true });
    database = new DatabaseSync(path);
    database.exec("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS agent_tasks (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, value TEXT NOT NULL, created_at TEXT NOT NULL); CREATE INDEX IF NOT EXISTS agent_tasks_workspace ON agent_tasks(workspace_id, created_at DESC)");
  }
  return database;
}
export async function workspaceId() {
  const jar = await cookies();
  const existing = jar.get("talentkwara_workspace")?.value;
  if (existing && /^[a-f0-9]{64}$/.test(existing)) return existing;
  const id = randomBytes(32).toString("hex");
  jar.set("talentkwara_workspace", id, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE === "true", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return id;
}
export function readWorkspace(id: string): Workspace {
  const row = db().prepare("SELECT value FROM workspaces WHERE id=?").get(id) as { value: string } | undefined;
  return row ? JSON.parse(row.value) : { profile: structuredClone(emptyProfile), applications: [], leads: [], jobs: [] };
}
export function saveWorkspace(id: string, value: Workspace) {
  db().prepare("INSERT INTO workspaces (id,value,updated_at) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").run(id, JSON.stringify(value), new Date().toISOString());
}
export function deleteWorkspace(id: string) { db().prepare("DELETE FROM workspaces WHERE id=?").run(id); db().prepare("DELETE FROM agent_tasks WHERE workspace_id=?").run(id); }
export function updateWorkspace(id: string, update: (w: Workspace) => Workspace) {
  const value = update(readWorkspace(id)); saveWorkspace(id, value); return value;
}

export function readAgentTasks(id: string): import("../agents/types").AgentTask[] {
  return (db().prepare("SELECT value FROM agent_tasks WHERE workspace_id=? ORDER BY created_at DESC LIMIT 30").all(id) as { value: string }[]).map(row => JSON.parse(row.value));
}
export function saveAgentTask(id: string, task: import("../agents/types").AgentTask) {
  db().prepare("INSERT INTO agent_tasks (id,workspace_id,value,created_at) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value").run(task.id, id, JSON.stringify(task), task.createdAt);
  db().prepare("DELETE FROM agent_tasks WHERE workspace_id=? AND id NOT IN (SELECT id FROM agent_tasks WHERE workspace_id=? ORDER BY created_at DESC LIMIT 30)").run(id, id);
}

export function deleteAgentTasks(id: string) { db().prepare("DELETE FROM agent_tasks WHERE workspace_id=?").run(id); }
