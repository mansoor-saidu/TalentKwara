"use client";
import { useEffect, useState } from "react";
import { getPending } from "./queue";
export function useOffline(scope: string) {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  useEffect(() => {
    const update = () => { setOnline(navigator.onLine); setPending(getPending(scope).length); };
    update(); window.addEventListener("online", update); window.addEventListener("offline", update); window.addEventListener("talentkwara-offline-queue", update);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); window.removeEventListener("talentkwara-offline-queue", update); };
  }, [scope]);
  return { online, pending };
}
