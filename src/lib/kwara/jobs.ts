export const KWARA_JOB_CATEGORIES = ["Retail & Sales", "Customer Service", "Administrative Support", "Creative & Design", "Technology & IT", "Education & Training", "Health & Social Services", "Agriculture & Food Processing", "General"] as const;
export const KWARA_TOWNS = ["Ilorin", "Offa", "Omu-Aran", "Jebba", "Lafiagi", "Pategi"] as const;
export function categorizeKwaraJob(title: string, _location: string): typeof KWARA_JOB_CATEGORIES[number] {
  const rules = [
    [/\b(software|developer|programmer|technician|it support)\b/i, "Technology & IT"],
    [/\b(retail|sales|shop|market)\b/i, "Retail & Sales"],
    [/\b(customer|support|service)\b/i, "Customer Service"],
    [/\b(admin|secretary|receptionist)\b/i, "Administrative Support"],
    [/\b(design|creative|graphic|content)\b/i, "Creative & Design"],
    [/\b(teach|tutor|education)\b/i, "Education & Training"],
    [/\b(nurse|health|caregiver|social worker)\b/i, "Health & Social Services"],
    [/\b(farm|agriculture|food processing)\b/i, "Agriculture & Food Processing"],
  ] as const;
  return rules.find(([pattern]) => pattern.test(title))?.[1] || "General";
}
