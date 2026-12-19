"use client";
import { useMemo, useState } from "react";
import { CheckCircle2, Clipboard, Download, FileText, Mail, Pencil } from "lucide-react";
import { tailorProfile, applicationMessage } from "@/lib/cv";
import { matchJob } from "@/lib/matching";
import type { Profile } from "@/lib/schemas";
import { addPending } from "@/lib/offline/queue";
import { ConversationalDesk } from "./conversation-desk";
import { ModeSwitchBar, type AppContext } from "./workspace";
import { Button, Empty, Field, Notice, PageTitle, Tag, formatDate } from "./ui";
export function CVStudio({ ctx }: { ctx: AppContext }) {
  const [busy, setBusy] = useState(false), [emailBusy, setEmailBusy] = useState(false), [reviewed, setReviewed] = useState(false), [copied, setCopied] = useState(false);
  const p = ctx.workspace.profile, job = ctx.targetJob;
  const cv = useMemo(() => tailorProfile(p, job || undefined), [p, job]);
  const [messageDraft, setMessageDraft] = useState<{ jobId: string; text: string } | null>(null);
  const message = job ? messageDraft?.jobId === job.id ? messageDraft.text : applicationMessage(p, job) : "";
  const match = job ? matchJob(p, job) : null;
  async function download(versionId?: string) {
    if (!navigator.onLine) {
      addPending(ctx.supabaseUser?.id || "guest", { type: "export_cv", data: versionId ? { versionId } : { jobId: job?.id } });
      ctx.notify("PDF export queued. It will download when you reconnect.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/cv", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(versionId ? { versionId } : { jobId: job?.id }) });
      if (!res.ok) { const body = await res.json(); throw new Error(body.error || "The PDF could not be generated."); }
      const blob = await res.blob(), url = URL.createObjectURL(blob), anchor = document.createElement("a"); anchor.href = url; anchor.download = `${p.name.replace(/[^a-z0-9]/gi, "-")}-CV.pdf`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (!versionId && job && !ctx.workspace.applications.some(a => a.jobId === job.id)) await ctx.saveApplication(job.id, "preparing");
      await ctx.refresh();
      ctx.notify("Your PDF CV is ready. Review the downloaded copy before applying.");
    } catch (e) { ctx.notify((e as Error).message, true); } finally { setBusy(false); }
  }
  async function downloadText(type: "linkedin" | "cover-letter") {
    setBusy(true);
    try {
      const res = await fetch("/api/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, jobId: job?.id }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Export failed.");
      const url = URL.createObjectURL(new Blob([body.content], { type: "text/plain;charset=utf-8" }));
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = type === "linkedin" ? "linkedin-profile.txt" : "cover-letter.txt"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      ctx.notify("Draft downloaded. Review it before sharing.");
    } catch (e) { ctx.notify((e as Error).message, true); } finally { setBusy(false); }
  }
  async function emailToInbox(kind: "cv_ready" | "application_pack") {
    setEmailBusy(true);
    try {
      const res = await fetch("/api/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, jobId: job?.id, attachCv: true, messageDraft: kind === "application_pack" ? message : undefined }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Email delivery failed.");
      ctx.notify(`Sent ${kind === "application_pack" ? "application pack and PDF CV" : "PDF CV"} to ${body.to}.`);
    } catch (e) { ctx.notify((e as Error).message, true); } finally { setEmailBusy(false); }
  }
  if (!p.confirmed || !p.name || !p.skills.length) return <><PageTitle title="A CV you can stand behind." description="A clean layout. Relevant experience. Every claim yours." /><Empty icon={FileText} title="Start with a confirmed profile" action={<Button onClick={() => ctx.navigate("profile")}>Build or review my profile</Button>}>Add your name, skills and experience, then confirm the facts. Your CV will appear here.</Empty></>;
  return <><PageTitle title="Your tailored CV" description="Choose a role, check the facts, and download a CV you can send." action={!ctx.conversationalMode ? <Button busy={busy} disabled={!reviewed} onClick={() => download()}><Download size={17} />Download PDF</Button> : undefined} /><ModeSwitchBar ctx={ctx} flow="tailor" editorLabel="A4 CV studio" />{ctx.conversationalMode ? <ConversationalDesk adapter={ctx.conversationAdapter} initialFlow="tailor" showFlowTabs={false} /> : <div className="cv-layout"><aside className="cv-controls"><section className="panel"><h2>Prepare your CV</h2><Field label="Tailor to an opportunity"><select value={job?.id || ""} onChange={e => { ctx.setTargetJob(ctx.jobs.find(j => j.id === e.target.value) || null); setReviewed(false); }}><option value="">General CV</option>{ctx.jobs.map(j => <option value={j.id} key={j.id}>{j.title}{j.isDemo ? " (sample)" : ""}</option>)}</select></Field>{job && <><p className="target-company">{job.company}</p><Tag tone="green">{match?.score}/100 profile fit</Tag><p className="muted">Relevant skills and existing bullets move up. No new experience or qualifications are added.</p></>}<div className="cv-template-info"><FileText size={24} /><div><strong>Essential</strong><small>Single column, selectable text, A4</small></div><CheckCircle2 size={17} /></div><Button variant="secondary" onClick={() => ctx.navigate("profile")}><Pencil size={16} />Edit profile content</Button></section>{match && <section className="panel"><h2>Before you apply</h2><p className="muted">{match.tip}</p>{!!match.missing.length && <><h3>Not evidenced yet</h3><div className="skill-tags">{match.missing.map(s => <Tag tone="amber" key={s}>{s}</Tag>)}</div></>}{match.eligibility !== "eligible" && <Notice tone="warning">{match.eligibilityReason}</Notice>}</section>}<section className="panel"><h2>Other exports</h2><p className="muted">Text drafts and inbox copies from your confirmed facts.</p><div className="button-row"><Button variant="secondary" busy={busy} onClick={() => downloadText("linkedin")}>LinkedIn text</Button><Button variant="secondary" busy={busy} disabled={!job} onClick={() => downloadText("cover-letter")}>Cover letter</Button>{(p.email || ctx.supabaseUser?.email) && <Button variant="secondary" busy={emailBusy} disabled={!reviewed} onClick={() => emailToInbox("cv_ready")}><Mail size={16} />Email PDF to me</Button>}</div></section><section className="export-check"><label className="checkbox-label"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} /><span>I’ve reviewed this CV and confirm its content is accurate.</span></label><Button busy={busy} disabled={!reviewed} onClick={() => download()}><Download size={17} />Download PDF CV</Button></section>{!!ctx.workspace.cvExports?.length && <section className="panel export-history"><h2>Recent CV exports</h2>{ctx.workspace.cvExports.slice(0, 5).map(v => <div className="export-history-row" key={v.id}><div><strong>{v.label}</strong><small>{formatDate(v.createdAt)}</small></div><button className="icon-button" aria-label={`Download saved ${v.label} CV`} disabled={busy} onClick={() => download(v.id)}><Download size={16} /></button></div>)}</section>}</aside><div className="cv-preview-area"><div className="preview-toolbar"><span><FileText size={16} />CV preview</span><span>{p.isDemo ? "Sample candidate" : "Essential template"}</span></div><CVPreview profile={cv} />{job && <section className="panel application-message"><div className="section-heading"><div><h2>Your application message</h2><p>Review and personalize this draft before sending.</p></div><div className="button-row">{(p.email || ctx.supabaseUser?.email) && <Button variant="secondary" busy={emailBusy} onClick={() => emailToInbox("application_pack")}><Mail size={16} />Email pack to me</Button>}<Button variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(message); setCopied(true); ctx.notify("Application message copied."); } catch { ctx.notify("Clipboard is unavailable. Select and copy the message below.", true); } }}><Clipboard size={16} />{copied ? "Copied" : "Copy"}</Button></div></div>{job.isDemo && <Notice tone="warning">This is a demonstration application for a fictional vacancy.</Notice>}<textarea aria-label="Application message draft" rows={12} value={message} onChange={e => { setMessageDraft({ jobId: job.id, text: e.target.value }); setCopied(false); }} /><p className="muted">{job.subjectLine ? `Required subject: ${job.subjectLine}` : `Suggested subject: Application for ${job.title} — ${p.name}`}</p><div className="attachment-list"><strong>Attachment checklist</strong>{(job.requiredDocuments.length ? job.requiredDocuments : ["Check the source for required documents"]).map(d => <label className="checkbox-label" key={d}><input type="checkbox" />{d}</label>)}</div></section>}</div></div>}</>;
}
function CVPreview({ profile: p }: { profile: Profile }) { return <article className="cv-paper" aria-label="CV document preview"><header><h2>{p.name}</h2>{p.headline && <p className="cv-headline">{p.headline}</p>}<p className="cv-contact">{[p.city, p.state, p.country].filter(Boolean).join(", ")}{p.email ? ` | ${p.email}` : ""}{p.phone ? ` | ${p.phone}` : ""}</p></header>{p.summary && <section><h3>Profile</h3><p>{p.summary}</p></section>}{!!p.skills.length && <section><h3>Skills</h3><p>{p.skills.join(", ")}</p></section>}{!!p.experience.length && <section><h3>Experience</h3>{p.experience.map(e => <div className="cv-experience" key={e.id}><h4>{e.title}{e.organization ? ` — ${e.organization}` : ""}</h4>{e.dates && <p className="cv-dates">{e.dates}</p>}<ul>{e.bullets.filter(Boolean).map((b, i) => <li key={i}>{b}</li>)}</ul></div>)}</section>}{p.projects && <section><h3>Projects & practical work</h3><p className="preserve-lines">{p.projects}</p></section>}{p.education && <section><h3>Education & training</h3><p className="preserve-lines">{p.education}</p></section>}{!["unknown", "not_started", "not_applicable"].includes(p.nysc) && <section><h3>NYSC</h3><p>{p.nysc === "completed" ? "Completed" : p.nysc === "serving" ? "Currently serving" : "Exempt"}</p></section>}{p.isDemo && <p className="cv-demo-note">Sample candidate — demonstration only</p>}</article>; }
