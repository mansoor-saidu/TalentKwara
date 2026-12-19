import { z } from "zod";
import { AppError } from "./http";
import type { Settings } from "../schemas";
export function settings(): Settings {
  return { ai: process.env.GEMINI_API_KEY ? "gemini" : process.env.OPENAI_API_KEY ? "openai" : "local", search: !!process.env.TAVILY_API_KEY, x: !!process.env.X_BEARER_TOKEN, video: !!process.env.GEMINI_API_KEY };
}
export type MediaInput = { mimeType: string; data?: string; uri?: string };
export async function structuredAI<T>(schema: z.ZodType<T>, system: string, input: string, media?: MediaInput): Promise<T> {
  const provider = settings().ai;
  const jsonSchema = z.toJSONSchema(schema);
  // Gemini's constrained decoder rejects large nested schemas with length and array limits.
  // Keep the field shape for generation; Zod still enforces the full limits afterward.
  const geminiSchema = JSON.parse(JSON.stringify(jsonSchema), (key, value) =>
    ["maxLength", "minLength", "maxItems", "minItems", "additionalProperties"].includes(key) ? undefined : value
  );
  if (provider === "gemini") {
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const parts: Record<string, unknown>[] = [];
    if (media?.data) parts.push({ inlineData: { mimeType: media.mimeType, data: media.data } });
    if (media?.uri) parts.push({ fileData: { mimeType: media.mimeType, fileUri: media.uri } });
    parts.push({ text: input });
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", responseJsonSchema: geminiSchema, temperature: 0.1 } }), signal: AbortSignal.timeout(90000),
    });
    if (!res.ok) throw new AppError(`The AI provider could not process this request (${res.status}). Check the configured model and server API key, or use manual entry.`, 502, "AI_UNAVAILABLE");
    const body = await res.json();
    const text = body.candidates?.[0]?.content?.parts?.map((p: { text?: string; thought?: boolean }) => p.thought ? "" : p.text || "").join("");
    if (!text) throw new AppError("The model returned no extractable content. Try a clearer source or enter the details manually.", 422);
    try { return schema.parse(JSON.parse(text)); } catch { throw new AppError("The AI response did not pass validation. Your existing work was not changed.", 502, "MODEL_OUTPUT_INVALID"); }
  }
  if (provider === "openai") {
    if (media) throw new AppError("Video and image imports currently require a Gemini key. Paste the source text to continue.", 503, "GEMINI_REQUIRED");
    const res = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", messages: [{ role: "system", content: system }, { role: "user", content: input }], response_format: { type: "json_schema", json_schema: { name: "talentkwara_result", strict: true, schema: jsonSchema } } }), signal: AbortSignal.timeout(90000) });
    if (!res.ok) throw new AppError(`The AI provider could not process this request (${res.status}). Check the server configuration or use manual entry.`, 502, "AI_UNAVAILABLE");
    const body = await res.json();
    try { return schema.parse(JSON.parse(body.choices?.[0]?.message?.content || "")); } catch { throw new AppError("The AI response did not pass validation. Please try again or enter the information manually.", 502, "MODEL_OUTPUT_INVALID"); }
  }
  throw new AppError("Add a server-side AI key to use this feature. Manual entry is available now.", 503, "AI_NOT_CONFIGURED");
}
