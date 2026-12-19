import { Webhook } from "standardwebhooks";
import { z } from "zod";

const hookSchema = z.object({
  user: z.object({ email: z.string().email(), new_email: z.string().optional() }),
  email_data: z.object({
    token: z.string().regex(/^\d{6,10}$/),
    token_new: z.string().optional(),
    token_hash_new: z.string().optional(),
    email_action_type: z.enum(["signup", "magiclink", "recovery", "invite", "email_change", "reauthentication"]),
  }),
});

export function verifyAuthEmail(payload: string, headers: Record<string, string>, secret: string) {
  // Supabase prefixes hook secrets with a version before the standard whsec_ prefix.
  const normalized = secret.replace(/^v1,/, "");
  const verified = new Webhook(normalized).verify(payload, headers);
  return hookSchema.parse(verified);
}

export function authEmailRecipients(event: z.infer<typeof hookSchema>) {
  const { user, email_data: data } = event;
  if (data.email_action_type !== "email_change") return [{ to: user.email, code: data.token }];
  if (!user.new_email || !z.string().email().safeParse(user.new_email).success) throw new Error("New email missing");
  if (data.token_new && data.token_hash_new) {
    if (!/^\d{6,10}$/.test(data.token_new)) throw new Error("Invalid new-email token");
    return [{ to: user.email, code: data.token }, { to: user.new_email, code: data.token_new }];
  }
  const code = data.token_new || data.token;
  if (!/^\d{6,10}$/.test(code)) throw new Error("Invalid email token");
  return [{ to: user.new_email, code }];
}

export function buildAuthEmail(code: string, action: string) {
  if (!/^\d{6,10}$/.test(code)) throw new Error("Invalid email token");
  const purpose = action === "recovery" ? "continue resetting your password" : action === "email_change" ? "confirm your email address" : "finish signing in to TalentKwara";
  return {
    subject: "Your TalentKwara verification code",
    text: `Your TalentKwara verification code is ${code}.\n\nEnter this code in TalentKwara to ${purpose}. Use only the latest code you requested.\n\nNever share this code. If you did not request it, ignore this email.\n\nTalentKwara Career Desk`,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head><body style="margin:0;padding:32px 16px;background:#f5f8f3;color:#173a2b;font-family:Arial,sans-serif"><table role="presentation" style="width:100%;max-width:520px;margin:auto;background:#fffefb;border-radius:16px" cellspacing="0" cellpadding="0"><tr><td style="padding:32px"><strong style="font-size:21px">TalentKwara</strong><h1 style="font-size:24px;margin:28px 0 12px">Your verification code</h1><p style="line-height:1.6">Enter this code in TalentKwara to ${purpose}.</p><p style="padding:20px;background:#eff5eb;border-radius:12px;text-align:center;font-size:32px;font-weight:700;letter-spacing:6px">${code}</p><p style="font-size:14px;line-height:1.6">Use only the latest code you requested. Never share this code.</p><p style="font-size:13px;color:#4c6253;line-height:1.6">If you did not request this email, you can ignore it.</p></td></tr></table></body></html>`,
  };
}

export async function handleAuthEmail(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  if (!env.SEND_EMAIL_HOOK_SECRET) return Response.json({ error: { http_code: 503, message: "Auth email delivery is not configured." } }, { status: 503 });
  if (Number(request.headers.get("content-length") || 0) > 131072) return Response.json({ error: "Payload too large" }, { status: 413 });
  const payload = await request.text();
  if (new TextEncoder().encode(payload).length > 131072) return Response.json({ error: "Payload too large" }, { status: 413 });
  let event: ReturnType<typeof verifyAuthEmail>;
  try {
    event = verifyAuthEmail(payload, Object.fromEntries(request.headers), env.SEND_EMAIL_HOOK_SECRET);
  } catch {
    // Do not log auth bodies, recipient addresses, signatures or one-time codes.
    return Response.json({ error: { http_code: 401, message: "Invalid auth email webhook." } }, { status: 401 });
  }
  try {
    const recipients = authEmailRecipients(event);
    await Promise.all(recipients.map(({ to, code }) => env.EMAIL.send({
      to,
      from: { email: env.EMAIL_FROM || "welcome@talentkwara.biztools.com.ng", name: env.EMAIL_FROM_NAME || "TalentKwara" },
      ...buildAuthEmail(code, event.email_data.email_action_type),
    })));
    return Response.json({});
  } catch {
    return Response.json({ error: { http_code: 502, message: "TalentKwara could not deliver the verification code. Please try again." } }, { status: 502 });
  }
}
