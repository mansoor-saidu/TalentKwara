"use client";
import { useEffect, useState } from "react";
import type { AgentTask, AgentType } from "@/lib/agents/types";
import type { Job, Workspace } from "@/lib/schemas";
import { Button, Field, Notice } from "../ui";
const labels: Record<AgentType, string> = { cv_parser: "Parse CV notes", job_matcher: "Match role", interview_preparer: "Prepare interview", skill_analyst: "Analyze skill evidence", learning_recommender: "Find learning resources" };
export function AgentWorkflow({ workspace, jobs }: { workspace: Workspace; jobs: Job[] }) {
  const [history, setHistory] = useState<AgentTask[]>([]);
  const [type, setType] = useState<AgentType>("job_matcher");
  const [jobId, setJobId] = useState("");
  const [skill, setSkill] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { fetch("/api/agents").then(r => r.json()).then(d => setHistory(d.history || [])).catch(() => setError("Agent history is unavailable.")); }, []);
  const job = jobs.find(j => j.id === jobId);
  async function run() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/agents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, input: { jobId, skill, text } }) });
      const body = await res.json();
      if (!res.ok && !body.id) throw new Error(body.error || "Agent request failed.");
      setHistory(current => [body, ...current.filter(t => t.id !== body.id)].slice(0, 30));
      if (body.status === "failed") setError(body.error || "Agent request failed.");
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <details className="panel agent-workflow"><summary>Career tools & agent history</summary><div className="agent-workflow-body"><div className="section-heading"><div><h2>Career agents</h2><p>Run a focused check, then review its result. Agents never edit your profile automatically.</p></div></div><div className="form-grid"><Field label="Task"><select value={type} onChange={e => setType(e.target.value as AgentType)}>{Object.entries(labels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></Field>{type !== "cv_parser" && <Field label="Opportunity"><select value={jobId} onChange={e => { setJobId(e.target.value); setSkill(""); }}><option value="">Choose a role</option>{jobs.map(j => <option value={j.id} key={j.id}>{j.title}{j.isDemo ? " (sample)" : ""}</option>)}</select></Field>}</div>{type === "cv_parser" ? <Field onPasteText={setText} label="CV notes to parse"><textarea rows={4} value={text} maxLength={60000} onChange={e => setText(e.target.value)} placeholder="Paste experience and education details…" /></Field> : type === "learning_recommender" && job ? <Field label="Listed skill"><select value={skill} onChange={e => setSkill(e.target.value)}><option value="">Choose a skill</option>{[...new Set([...job.requiredSkills, ...job.preferredSkills])].map(s => <option key={s}>{s}</option>)}</select></Field> : null}<Button busy={busy} disabled={type === "cv_parser" ? text.trim().length < 10 : !jobId || (type === "learning_recommender" && !skill)} onClick={run}>Run {labels[type].toLowerCase()}</Button>{!workspace.profile.confirmed && type !== "cv_parser" && <p className="muted">Confirm your profile before running match, interview, or learning agents.</p>}{error && <Notice tone="warning">{error}</Notice>}<details className="agent-history"><summary>Agent history ({history.length})</summary>{history.length ? history.map(task => <article key={task.id} className="agent-task"><h3>{labels[task.type]} · {task.status}</h3><small>{new Date(task.createdAt).toLocaleString()} · {task.metrics?.responseTimeMs ?? 0} ms</small><ol>{task.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>{task.output && <pre>{JSON.stringify(task.output, null, 2)}</pre>}{task.error && <p role="alert">{task.error}</p>}</article>) : <p>No agent runs yet.</p>}</details></div></details>;
}
