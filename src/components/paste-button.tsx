"use client";

import { useState } from "react";
import { ClipboardPaste } from "lucide-react";
import "./paste-button.css";

export function PasteButton({ onPaste, label = "text", disabled = false }: { onPaste: (text: string) => void; label?: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  async function paste() {
    setBusy(true);
    setFeedback("");
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) { setFeedback("Your clipboard is empty."); return; }
      onPaste(text);
      setFeedback("Pasted. Review before continuing.");
    } catch {
      setFeedback("Tap the field and use your keyboard’s Paste option, or press Ctrl+V / ⌘V.");
    } finally { setBusy(false); }
  }
  return <span className="tk-paste-control"><button type="button" className="tk-paste-button" aria-label={`Paste ${label} from clipboard`} disabled={disabled || busy} onClick={() => void paste()}><ClipboardPaste size={15} aria-hidden="true" />{busy ? "Pasting…" : "Paste"}</button>{feedback && <small className="tk-paste-feedback" role="status">{feedback}</small>}</span>;
}
