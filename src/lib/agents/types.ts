export type AgentType = "cv_parser" | "job_matcher" | "interview_preparer" | "skill_analyst" | "learning_recommender";
export type AgentTask = {
  id: string;
  type: AgentType;
  status: "pending" | "running" | "completed" | "failed";
  input: { jobId?: string; skill?: string; textLength?: number };
  output?: Record<string, unknown>;
  steps: string[];
  metrics?: { responseTimeMs: number; tokensUsed: number | null };
  createdAt: string;
  completedAt?: string;
  error?: string;
};
