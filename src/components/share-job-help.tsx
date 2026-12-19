"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export function ShareJobHelp() {
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    function ready(event: Event) { event.preventDefault(); setInstall(event as InstallPrompt); }
    window.addEventListener("beforeinstallprompt", ready);
    return () => window.removeEventListener("beforeinstallprompt", ready);
  }, []);
  return <details className="tk-share-help"><summary><Share2 size={18} aria-hidden="true" />Save a job from your phone</summary><div><p>On Android, install TalentKwara from Chrome’s menu. Then share a job link or text and choose TalentKwara. We’ll open a draft for you to review.</p>{install && <button type="button" onClick={async () => { await install.prompt(); const choice = await install.userChoice; setNotice(choice.outcome === "accepted" ? "Once installed, look for TalentKwara in your Share menu." : "You can keep pasting job links here."); setInstall(null); }}>Install TalentKwara</button>}<p>On iPhone, sharing will be available with the native app. You can paste a link or upload a flyer here now. <Link href="/add-to-ios">Add to iOS: installation steps</Link></p>{notice && <p role="status">{notice}</p>}</div></details>;
}
