export type ExperienceSuggestion = { original: string; proposed: string; skills: string[] };
// Suggestions are based on explicit activities only and still need candidate review.
const patterns = [
  { regex: /(?:helped|worked)\s+(?:at|in|with)\s+(?:my\s+)?(?:family'?s?\s+)?(?:shop|store|market)/i, proposed: "Supported day-to-day work in a shop or market.", skills: ["Retail experience"] },
  { regex: /(?:sold|sell(?:ing)?)\s+(?:goods|products|items)\s+(?:at|in)\s+(?:the\s+)?(?:market|shop|store)/i, proposed: "Sold products in a market or shop.", skills: ["Sales"] },
  { regex: /(?:tracked|recorded|counted)\s+(?:stock|inventory)/i, proposed: "Tracked stock or inventory.", skills: ["Stock management"] },
  { regex: /(?:designed|made)\s+(?:posters?|flyers?|graphics?)/i, proposed: "Created posters, flyers or graphics.", skills: ["Content creation"] },
];
export function formalizeExperience(text: string): ExperienceSuggestion[] {
  return patterns.filter(p => p.regex.test(text)).map(p => ({ original: text, proposed: p.proposed, skills: p.skills }));
}
