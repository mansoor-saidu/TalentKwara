"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download } from "lucide-react";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};

export function InstallPromptButton() {
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    function onReady(event: Event) {
      event.preventDefault();
      setInstall(event as InstallPrompt);
    }
    window.addEventListener("beforeinstallprompt", onReady);
    return () => window.removeEventListener("beforeinstallprompt", onReady);
  }, []);

  if (!install && !notice) {
    return (
      <a href="#install-platforms" className="install-cta">
        Show installation steps
      </a>
    );
  }

  return (
    <div className="install-prompt-wrap">
      {install && (
        <button
          type="button"
          className="install-cta"
          onClick={async () => {
            await install.prompt();
            const choice = await install.userChoice;
            setNotice(
              choice.outcome === "accepted"
                ? "TalentKwara is installing on your device."
                : "You can also install anytime from your browser menu below.",
            );
            setInstall(null);
          }}
        >
          <Download size={18} aria-hidden="true" />
          Install TalentKwara
        </button>
      )}
      {notice && (
        <p className="install-inline-status" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}

export function CopyHandoffButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className="install-copy-btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      <span>{copied ? "Copied handoff link" : "Copy handoff link"}</span>
    </button>
  );
}
