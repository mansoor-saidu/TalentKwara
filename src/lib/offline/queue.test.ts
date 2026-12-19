import { beforeEach, expect, it, vi } from "vitest";
import { addPending, getPending, removePending } from "./queue";
import { emptyProfile } from "../schemas";
const data = new Map<string, string>();
beforeEach(() => {
  data.clear();
  vi.stubGlobal("localStorage", { getItem: (key: string) => data.get(key) || null, setItem: (key: string, value: string) => data.set(key, value), removeItem: (key: string) => data.delete(key) });
  vi.stubGlobal("window", { dispatchEvent: () => {} });
});
it("keeps offline edits scoped and replaces stale profile drafts", () => {
  addPending("one", { type: "save_profile", data: emptyProfile });
  addPending("one", { type: "save_profile", data: { ...emptyProfile, name: "Amina" } });
  addPending("two", { type: "export_cv", data: {} });
  expect(getPending("one")).toHaveLength(1);
  expect(getPending("one")[0].data).toMatchObject({ name: "Amina" });
  expect(getPending("two")).toHaveLength(1);
  removePending("one", getPending("one")[0].id);
  expect(getPending("one")).toEqual([]);
});
