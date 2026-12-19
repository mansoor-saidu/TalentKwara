import type { Application, Profile } from "../schemas";
export type OfflineTask =
  | { id: string; type: "save_profile"; data: Profile; createdAt: string }
  | { id: string; type: "save_application"; data: Application; createdAt: string }
  | { id: string; type: "export_cv"; data: { jobId?: string; versionId?: string }; createdAt: string };
type OfflineTaskInput =
  | { type: "save_profile"; data: Profile }
  | { type: "save_application"; data: Application }
  | { type: "export_cv"; data: { jobId?: string; versionId?: string } };
const key = (scope: string) => `talentkwara_offline_queue_v1:${scope}`;
export function getPending(scope: string): OfflineTask[] {
  if (typeof window === "undefined") return [];
  try { const data = JSON.parse(localStorage.getItem(key(scope)) || "[]"); return Array.isArray(data) ? data : []; } catch { return []; }
}
export function addPending(scope: string, task: OfflineTaskInput) {
  const tasks = getPending(scope).filter(t => {
    if (task.type === "save_profile") return t.type !== "save_profile";
    if (task.type === "save_application") return t.type !== "save_application" || t.data.jobId !== task.data.jobId;
    return t.type !== "export_cv" || t.data.jobId !== task.data.jobId || t.data.versionId !== task.data.versionId;
  });
  tasks.push({ ...task, id: crypto.randomUUID(), createdAt: new Date().toISOString() } as OfflineTask);
  localStorage.setItem(key(scope), JSON.stringify(tasks));
  window.dispatchEvent(new Event("talentkwara-offline-queue"));
}
export function removePending(scope: string, id: string) {
  localStorage.setItem(key(scope), JSON.stringify(getPending(scope).filter(t => t.id !== id)));
  window.dispatchEvent(new Event("talentkwara-offline-queue"));
}
export function clearPending(scope: string) { localStorage.removeItem(key(scope)); window.dispatchEvent(new Event("talentkwara-offline-queue")); }
