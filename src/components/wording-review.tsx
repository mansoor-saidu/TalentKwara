"use client";
import { useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import type { Profile } from "@/lib/schemas";
import type { AppContext } from "./workspace";
import { Button, Notice } from "./ui";
type Suggestion = { experienceId: string; original: string; proposed: string; reason: string };
export function WordingReview({ profile, update, ctx }: { profile: Profile; update: (p: Profile) => void; ctx: AppContext }) {
  const [busy, setBusy] = useState(false), [suggestions, setSuggestions] = useState<Suggestion[]>([]), [questions, setQuestions] = useState<string[]>([]), [attempted, setAttempted] = useState(false);
  async function improve() { setBusy(true); try { const result = await ctx.improveWording(profile); setSuggestions(result.suggestions); setQuestions(result.questions); setAttempted(true); } catch (e) { ctx.notify((e as Error).message, true); } finally { setBusy(false); } }
  function accept(s: Suggestion) {
    const current = profile.experience.find(e => e.id === s.experienceId);
    if (!current?.bullets.includes(s.original)) { ctx.notify("The original activity has changed. Generate a fresh suggestion before applying this wording.", true); return; }
    update({ ...profile, confirmed: false, experience: profile.experience.map(e => e.id === s.experienceId ? { ...e, bullets: e.bullets.map(b => b === s.original ? s.proposed : b) } : e) });
    setSuggestions(list => list.filter(v => v !== s)); ctx.notify("Wording updated in your draft. Review and reconfirm the facts before saving.");
  }
  return <section className="panel wording-review"><div className="section-heading"><div><h2>Stronger wording. The same facts.</h2><p>Polish activities you’ve described, then review each suggestion.</p></div><Button variant="secondary" busy={busy} disabled={!profile.experience.some(e => e.bullets.some(b => b.trim()))} onClick={improve}><Sparkles size={16} />Polish wording</Button></div>{suggestions.map((s, i) => <div className="wording-proposal" key={`${s.experienceId}-${i}`}><small>Original activity</small><p>{s.original}</p><small>Suggested wording</small><p><strong>{s.proposed}</strong></p><p className="muted">{s.reason}</p><div className="button-row"><Button variant="secondary" onClick={() => accept(s)}><Check size={15} />Use this wording</Button><Button variant="ghost" onClick={() => setSuggestions(list => list.filter(v => v !== s))}><X size={15} />Dismiss</Button></div></div>)}{!!questions.length && <div className="questions-panel"><h3>To make your experience clearer</h3><ul>{questions.map(q => <li key={q}>{q}</li>)}</ul><p>Use your answers to update the activities above. Never add a result you cannot confirm.</p></div>}{attempted && !suggestions.length && !questions.length && <Notice>No wording changes were suggested. Your existing activities remain unchanged.</Notice>}{ctx.settings.ai === "local" && <p className="muted">AI rewriting is not connected. Guided questions are available to help you improve your own wording.</p>}</section>;
}
