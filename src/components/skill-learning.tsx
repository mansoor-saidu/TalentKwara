"use client";
import { useEffect, useRef, useState } from "react";
import { BookOpen, ExternalLink, RefreshCw, Search, X } from "lucide-react";
import { learningSkills, type LearningResponse } from "@/lib/learning";
import { canonical } from "@/lib/matching";
import type { Job } from "@/lib/schemas";
import type { AppContext } from "./workspace";
import { Button, Field, Notice, Tag } from "./ui";
export function SkillLearning({ ctx, job, close }: { ctx: AppContext; job: Job; close: () => void }) {
  const skills = learningSkills(ctx.workspace.profile, job);
  const [skill, setSkill] = useState(skills[0] || ""), [result, setResult] = useState<LearningResponse | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const section = useRef<HTMLElement>(null), request = useRef(0);
  async function search(selected: string) {
    const sequence = ++request.current; setBusy(true); setError(""); setResult(null);
    try { const data = await ctx.findLearning(job.id, selected); if (sequence === request.current) setResult(data); }
    catch (e) { if (sequence === request.current) setError((e as Error).message); }
    finally { if (sequence === request.current) setBusy(false); }
  }
  useEffect(() => { section.current?.focus({ preventScroll: true }); section.current?.scrollIntoView({ behavior: "instant", block: "start" }); if (skills[0]) void search(skills[0]); return () => { request.current++; }; }, [job.id]);
  const owned = ctx.workspace.profile.confirmed && ctx.workspace.profile.skills.some(s => canonical(s) === canonical(skill));
  return <section className="skill-learning detail-section" ref={section} tabIndex={-1} aria-labelledby="skill-learning-title">
    <div className="section-heading"><div><h2 id="skill-learning-title">Build a skill for this role</h2><p>Find a practical starting point on YouTube or Udemy.</p></div><button className="icon-button" onClick={close} aria-label="Close learning resources"><X size={19} /></button></div>
    <form className="learning-search" onSubmit={e => { e.preventDefault(); void search(skill); }}><Field label="Skill to learn"><select value={skill} onChange={e => { setSkill(e.target.value); setResult(null); setError(""); request.current++; setBusy(false); }}>{skills.map(s => <option key={s} value={s}>{s}</option>)}</select></Field><Button variant="secondary" type="submit" busy={busy} disabled={!skill}><Search size={16} />Find resources</Button></form>
    <p className="muted learning-context">{!ctx.workspace.profile.confirmed ? "These skills come from the job listing. Confirm your profile to identify which ones you may need to develop." : owned ? "This skill is already in your confirmed profile. Use these resources to deepen your knowledge." : "This skill is not evidenced in your confirmed profile yet. Learning and practical work can help you develop it."}</p>
    {busy && <div className="learning-loading" role="status" aria-live="polite"><BookOpen size={20} /><span>Finding resources for {skill}…</span><p>Checking platform results and ranking relevant starting points.</p></div>}
    {error && <Notice tone="warning"><p>{error}</p><Button variant="ghost" onClick={() => search(skill)}><RefreshCw size={15} />Try again</Button></Notice>}
    {result && <><div className="learning-results-heading"><h3>{result.mode === "shortcuts" ? "Search the learning platforms" : `Resources for ${result.skill}`}</h3>{result.mode !== "shortcuts" && <Tag tone={result.mode === "ai_ranked" ? "green" : "neutral"}>{result.mode === "ai_ranked" ? "AI-ranked search results" : "Live search results"}</Tag>}</div>{result.notices.map(n => <Notice key={n}>{n}</Notice>)}
      {result.resources.length > 0 && <div className="learning-resource-list">{result.resources.map(r => <article className="learning-resource" key={r.id}><div><Tag tone={r.platform === "YouTube" ? "green" : "blue"}>{r.platform}</Tag><span>{r.platform === "YouTube" ? "Video" : "Course — check current price"}</span></div><h4><a href={r.url} target="_blank" rel="noreferrer">{r.title}<ExternalLink size={14} /></a></h4><p>{r.reason}</p>{r.snippet && <details><summary>View search evidence</summary><p>{r.snippet}</p></details>}</article>)}</div>}
      <div className="learning-shortcuts">{result.shortcuts.map(s => <a className="button secondary" key={s.platform} href={s.url} target="_blank" rel="noreferrer">Search {s.platform}<ExternalLink size={15} /></a>)}</div>
      <p className="learning-disclaimer">Check the level, syllabus and any cost before enrolling. Completing a resource won’t automatically add a skill to your CV or change your match score.</p>
    </>}
  </section>;
}
