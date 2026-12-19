export type JobProvider = "lever" | "ashby" | "remotive";
export const JOB_PROVIDERS = {
  lever: { name: "Lever", logo: "/sources/lever.png", url: "https://www.lever.co/" },
  ashby: { name: "Ashby", logo: "/sources/ashby.png", url: "https://www.ashbyhq.com/" },
  remotive: { name: "Remotive", logo: "/sources/remotive.png", url: "https://remotive.com/" },
} as const;
export type JobFeedStatus = { provider: JobProvider; state: "available" | "partial" | "unavailable"; count: number; checkedAt: string | null };
