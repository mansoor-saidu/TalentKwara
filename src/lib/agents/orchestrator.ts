import { z } from "zod";
import { matchJob } from "../matching";
import { parseProfile } from "../server/profile";
import { findLearningResources } from "../server/learning";
import { structuredAI, settings } from "../server/ai";
import { AppError } from "../server/http";
import type { Job, Workspace } from "../schemas";
import type { AgentTask, AgentType } from "./types";

const prepSchema = z.object({ questions: z.array(z.object({ question: z.string(), prepareWith: z.string() })).max(6) });
export async function runAgent(type: AgentType, workspace: Workspace, jobs: Job[], input: { text?: string; jobId?: string; skill?: string }, onProgress?: (task: AgentTask) => void): Promise<AgentTask> {
  const started = performance.now();
  const task: AgentTask = { id: crypto.randomUUID(), type, status: "running", input: { jobId: input.jobId, skill: input.skill, textLength: input.text?.length }, steps: ["Validated the request and workspace access."], createdAt: new Date().toISOString() };
  onProgress?.(task);
  try {
    let output: Record<string, unknown>;
    if (type === "cv_parser") {
      if (!input.text || input.text.trim().length < 10 || input.text.length > 60000) throw new AppError("Add CV text between 10 and 60,000 characters.");
      task.steps.push("Extracted explicit profile facts from the supplied text.");
      const result = await parseProfile(input.text);
      output = { profile: result.profile, questions: result.questions, evidence: result.evidence, mode: result.mode };
    } else {
      const job = jobs.find(j => j.id === input.jobId);
      if (!job) throw new AppError("Choose an opportunity in your workspace.", 404);
      if (!workspace.profile.confirmed) throw new AppError("Confirm your profile before running this agent.", 422);
      const match = matchJob(workspace.profile, job);
      if (type === "job_matcher") { task.steps.push("Compared confirmed profile evidence with listed requirements."); output = { score: match.score, eligibility: match.eligibility, matched: match.matched, missing: match.missing, breakdown: match.breakdown, explanation: match.why }; }
      else if (type === "skill_analyst") { task.steps.push("Separated evidenced requirements from missing evidence."); output = { evidenced: match.matched, notEvidenced: match.missing, coveragePercent: match.evidenceCoverage, note: "Missing evidence does not prove a skill is absent." }; }
      else if (type === "learning_recommender") {
        const skill = input.skill?.trim();
        if (!skill || ![...job.requiredSkills, ...job.preferredSkills].some(s => s.toLowerCase() === skill.toLowerCase())) throw new AppError("Choose a listed job skill.", 400);
        task.steps.push("Searched for learning resources linked to the selected skill.");
        const result = await findLearningResources(skill, job.title);
        output = { skill, resources: result.resources, shortcuts: result.shortcuts, notices: result.notices, mode: result.mode };
      } else {
        task.steps.push("Prepared questions tied to the selected role and confirmed experience.");
        if (settings().ai === "local") output = { questions: ["Which confirmed experience is most relevant to this role?", "What example could you describe honestly?"], mode: "guided" };
        else {
          const result = await structuredAI(prepSchema, "You prepare job interview practice questions. Use only supplied role requirements and confirmed profile facts. Return JSON questions with question and prepareWith. Do not invent the candidate's achievements, metrics, employer details, or correct answers. Do not include hidden reasoning.", JSON.stringify({ job: { title: job.title, company: job.company, description: job.description, requiredSkills: job.requiredSkills }, profile: { skills: workspace.profile.skills, experience: workspace.profile.experience } }));
          output = { ...result, mode: settings().ai };
        }
      }
    }
    task.output = output;
    task.status = "completed";
    task.steps.push("Returned the result for user review.");
  } catch (e) {
    task.status = "failed";
    task.error = e instanceof AppError ? e.message : "This agent could not complete the request.";
    task.steps.push("Stopped after an error; no profile or application was changed.");
  }
  task.completedAt = new Date().toISOString();
  task.metrics = { responseTimeMs: Math.round(performance.now() - started), tokensUsed: null };
  onProgress?.(task);
  return task;
}
