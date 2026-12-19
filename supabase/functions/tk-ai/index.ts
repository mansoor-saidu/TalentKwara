import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { corsHeaders, EdgeError, errorResponse, jsonResponse } from "../_shared/cors.ts";
import {
  callStructuredAI,
  detectSkills,
  edgeSettings,
  EXTRACTOR_PROMPT,
  localOpportunityFromText,
  type MediaInput,
  PARSER_PROMPT,
  requireCaller,
  SHARED_PROMPT,
} from "../_shared/ai.ts";

const emptyProfile = {
  name: "",
  email: "",
  phone: "",
  city: "",
  state: "Kwara",
  country: "Nigeria",
  headline: "",
  summary: "",
  skills: [] as string[],
  experience: [] as { id: string; title: string; organization: string; dates: string; bullets: string[] }[],
  education: "",
  projects: "",
  targetRoles: [] as string[],
  workModes: ["onsite", "hybrid", "remote"],
  willingToRelocate: false,
  nysc: "unknown",
  confirmed: false,
  isDemo: false,
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "settings") {
      return jsonResponse(edgeSettings());
    }

    if (action === "parse_profile") {
      await requireCaller(req, "parse", 8);
      const text = String(body?.text || "").slice(0, 60000);
      const media = body?.media as MediaInput | undefined;
      if (!media && text.trim().length < 10) {
        throw new EdgeError("Add a few details about your skills or experience first.");
      }
      const mode = edgeSettings().ai;
      if (mode !== "local") {
        const result = await callStructuredAI<{
          profile: typeof emptyProfile;
          questions: string[];
          evidence: { field: string; quote: string }[];
        }>(
          PARSER_PROMPT,
          JSON.stringify({ defaults: emptyProfile, source_text: text }),
          media,
        );
        return jsonResponse({
          profile: { ...emptyProfile, ...result.profile, confirmed: false, isDemo: false },
          questions: Array.isArray(result.questions) ? result.questions.slice(0, 4) : [],
          evidence: Array.isArray(result.evidence) ? result.evidence.slice(0, 30) : [],
          rawText: text,
          mode,
        });
      }
      const skills = detectSkills(text);
      const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "";
      const phone = text.match(/(?:\+234|0)[\d\s()-]{9,16}/)?.[0]?.trim() || "";
      return jsonResponse({
        profile: { ...emptyProfile, skills, email, phone },
        questions: [
          "What name and target role should appear on your CV?",
          "Which activities have you actually performed using these skills?",
          "What education or training would you like to include?",
        ],
        evidence: skills.map((s) => ({ field: "skills", quote: s })),
        rawText: text,
        mode: "local",
      });
    }

    if (action === "improve_cv") {
      await requireCaller(req, "improve", 6);
      const profile = body?.profile;
      if (!profile?.experience?.some((e: { bullets?: string[] }) => e.bullets?.some((b) => b.trim()))) {
        throw new EdgeError("Add an activity you actually performed before polishing its wording.");
      }
      const mode = edgeSettings().ai;
      if (mode === "local") {
        return jsonResponse({
          mode: "local",
          suggestions: [],
          questions: [
            "What did you do, which tool did you use, and who did it help?",
            "Is there a result you can confirm? Leave numbers out if you are unsure.",
          ],
        });
      }
      const result = await callStructuredAI<{
        suggestions: { experienceId: string; original: string; proposed: string; reason: string }[];
        questions: string[];
      }>(
        `${SHARED_PROMPT}\nPolish the supplied experience bullets without changing their meaning into JSON { "suggestions": [{ "experienceId": "", "original": "", "proposed": "", "reason": "" }], "questions": [] }. Each proposal must reference the exact original bullet and its experienceId. Improve grammar and action verbs only. Do not add activities, tools, outcomes, scope, proficiency, employers or numbers.`,
        JSON.stringify(profile),
      );
      const suggestions = (result.suggestions || []).filter((s) => {
        const exp = profile.experience.find((e: { id: string }) => e.id === s.experienceId);
        if (!exp?.bullets?.includes(s.original)) return false;
        const originalNumbers = new Set(s.original.match(/\d+(?:[.,]\d+)?%?/g) || []);
        return (s.proposed.match(/\d+(?:[.,]\d+)?%?/g) || []).every((n) => originalNumbers.has(n));
      });
      return jsonResponse({
        suggestions,
        questions: (result.questions || []).slice(0, 3),
        mode,
      });
    }

    if (action === "extract_opportunities") {
      const { user, userClient } = await requireCaller(req, "import", 6);
      let text = String(body?.text || "").trim().slice(0, 50000);
      const sourceLabel = String(body?.sourceLabel || "Pasted vacancy").slice(0, 240);
      const storagePath = body?.storagePath ? String(body.storagePath) : null;
      const mimeType = body?.mimeType ? String(body.mimeType) : "";
      let media = body?.media as MediaInput | undefined;

      if (storagePath) {
        if (!storagePath.startsWith(`${user.id}/`)) {
          throw new EdgeError("You can only import files from your own storage folder.", 403);
        }
        const { data: blob, error: dlErr } = await userClient.storage
          .from("vacancy-media")
          .download(storagePath);
        if (dlErr || !blob) throw new EdgeError("Uploaded media could not be read from storage.", 422);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        media = { mimeType: mimeType || blob.type || "image/jpeg", data: encodeBase64(bytes) };
        if (!text) {
          text = "Extract each explicit vacancy from this source. Preserve evidence and timestamps; flag unreadable information.";
        }
      }

      if (!media && text.length < 20) {
        throw new EdgeError("Paste at least a sentence of vacancy details or upload a flyer.");
      }

      const mode = edgeSettings().ai;
      let opportunities: ReturnType<typeof localOpportunityFromText>[] = [];
      let warnings: string[] = [];

      if (mode === "local" && !media) {
        if (
          !/(?:\b(hiring|vacancy|recruitment|apply|send your cv|we are looking)\b|\b(job title|position|role)\s*:)/i.test(
            text,
          )
        ) {
          opportunities = [];
          warnings = ["No explicit recruitment announcement was detected."];
        } else {
          opportunities = [localOpportunityFromText(text)];
          warnings = [
            "Basic text extraction only. Skills may be mentioned rather than required. Review every field before adding this opportunity.",
          ];
        }
      } else {
        const res = await callStructuredAI<{
          opportunities: ReturnType<typeof localOpportunityFromText>[];
          warnings: string[];
        }>(
          EXTRACTOR_PROMPT,
          JSON.stringify({ source_text: text, retrieved_at: new Date().toISOString() }),
          media,
        );
        opportunities = Array.isArray(res.opportunities) ? res.opportunities.slice(0, 10) : [];
        warnings = Array.isArray(res.warnings) ? [...res.warnings] : [];
        if (!media) {
          for (const item of opportunities) {
            if (
              item.applicationDestination &&
              !text.toLowerCase().includes(item.applicationDestination.toLowerCase())
            ) {
              item.applicationDestination = null;
              item.applicationType = "unknown";
              item.questions = [
                ...(item.questions || []),
                "The proposed application destination was not found in the source and was removed.",
              ];
            }
          }
        } else {
          warnings.push(
            "Image and video details require a manual check, especially email addresses, dates and URLs.",
          );
        }
      }

      const isDemo = /\b(fictional|illustrative|sample (vacancy|text|job))\b/i.test(text);
      const rowsToInsert = opportunities.map((o) => ({
        user_id: user.id,
        title: (o.title || "").slice(0, 200),
        company: (o.company || "").slice(0, 200),
        location: (o.location || "").slice(0, 200),
        work_mode: ["onsite", "hybrid", "remote", "unknown"].includes(o.workMode)
          ? o.workMode
          : "unknown",
        eligible_countries: (o.eligibleCountries || []).slice(0, 30),
        description: (o.description || "").slice(0, 15000),
        required_skills: (o.requiredSkills || []).slice(0, 60),
        preferred_skills: (o.preferredSkills || []).slice(0, 30),
        salary: (o.salary || "").slice(0, 300),
        deadline: o.deadline || null,
        application_type: [
          "external_form",
          "email",
          "whatsapp",
          "direct_message",
          "walk_in",
          "unknown",
        ].includes(o.applicationType)
          ? o.applicationType
          : "unknown",
        application_destination: o.applicationDestination || null,
        subject_line: o.subjectLine || null,
        required_documents: (o.requiredDocuments || []).slice(0, 20),
        instructions: (o.instructions || "").slice(0, 4000),
        evidence: Array.isArray(o.evidence) ? o.evidence.slice(0, 80) : [],
        questions: (o.questions || []).slice(0, 10),
        source_url: null,
        source_label: sourceLabel,
        media_path: storagePath,
        raw_text: media
          ? "Media content is stored privately in your workspace bucket. Review the original file."
          : text,
        status: "needs_review",
        warnings,
        is_demo: isDemo,
      }));

      let inserted: Record<string, unknown>[] = [];
      if (rowsToInsert.length) {
        const { data, error } = await userClient.from("leads").insert(rowsToInsert).select("*");
        if (error) throw new EdgeError(error.message, 400);
        inserted = data || [];
      }

      return jsonResponse({ leads: inserted, warnings, mode });
    }

    throw new EdgeError("Unknown AI action.", 400);
  } catch (e) {
    return errorResponse(e);
  }
});
