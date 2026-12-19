import { handleAuthEmail } from "./auth-email";

type EmailTemplateKind = "welcome" | "cv_ready" | "application_pack" | "custom";

interface IncomingAttachment {
  filename: string;
  type: string;
  content: string;
}

interface SendEmailPayload {
  kind?: EmailTemplateKind;
  to: string;
  name?: string;
  subject?: string;
  html?: string;
  text?: string;
  replyTo?: string;
  jobTitle?: string;
  company?: string;
  fitScore?: number;
  skills?: string[];
  messageDraft?: string;
  attachments?: IncomingAttachment[];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY_BYTES = 8 * 1024 * 1024; // 8 MiB ceiling for JSON + base64 PDF CV attachment

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function verifyBearerToken(provided: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(providedHash, expectedHash);
}

function wrapEditorialHtml(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:24px 16px;background:#f7f9f6;color:#1b3028;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;line-height:1.6;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #dfe6de;border-radius:8px;">
      <tr>
        <td style="padding:28px 28px 20px;border-bottom:1px solid #dfe6de;">
          <strong style="font-size:18px;color:#146747;letter-spacing:-0.02em;">TalentKwara</strong>
          <span style="font-size:13px;color:#627068;margin-left:8px;">Career Desk · Ilorin, Kwara</span>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          ${bodyHtml}
        </td>
      </tr>
      <tr>
        <td style="padding:18px 28px;background:#f2f7ef;border-top:1px solid #dfe6de;font-size:12px;color:#627068;">
          Sent from TalentKwara Career Desk. TalentKwara never charges application fees or submits applications to employers without you.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function buildTemplate(payload: SendEmailPayload): { subject: string; html: string; text: string } {
  const firstName = (payload.name || "").trim().split(/\s+/)[0] || "there";
  const safeFirst = escapeHtml(firstName);
  const kind = payload.kind || "welcome";

  if (kind === "custom") {
    const subject = (payload.subject || "").trim();
    const text = (payload.text || "").trim();
    const html = (payload.html || "").trim();
    if (!subject || (!text && !html)) {
      throw new TypeError("Custom emails require a subject and text or html body.");
    }
    return {
      subject,
      html: html || wrapEditorialHtml(subject, `<p>${escapeHtml(text)}</p>`),
      text: text || subject,
    };
  }

  if (kind === "cv_ready") {
    const rolePart = payload.jobTitle
      ? ` tailored for ${payload.jobTitle}${payload.company ? ` at ${payload.company}` : ""}`
      : "";
    const subject = payload.jobTitle
      ? `Your TalentKwara CV for ${payload.jobTitle}`
      : "Your confirmed TalentKwara CV";
    const skillsLine = payload.skills?.length
      ? payload.skills.slice(0, 10).join(", ")
      : "Confirmed on your profile";
    const hasPdf = Boolean(payload.attachments?.length);

    const html = wrapEditorialHtml(
      subject,
      `<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#1b3028;">Your CV is ready, ${safeFirst}.</h1>
      <p style="margin:0 0 16px;">Here is your confirmed TalentKwara CV${escapeHtml(rolePart)}—built strictly from facts you reviewed and confirmed.</p>
      <div style="padding:14px 16px;background:#f7f9f6;border:1px solid #dfe6de;border-radius:6px;margin:0 0 16px;">
        <div style="font-size:12px;color:#627068;margin-bottom:4px;">Highlighted skills</div>
        <div style="font-size:14px;font-weight:600;color:#1b3028;">${escapeHtml(skillsLine)}</div>
        ${
          typeof payload.fitScore === "number"
            ? `<div style="font-size:13px;color:#146747;margin-top:8px;">Current profile fit: <strong>${payload.fitScore}/100</strong></div>`
            : ""
        }
      </div>
      <p style="margin:0;font-size:14px;color:#627068;">${
        hasPdf
          ? "Your A4 PDF CV is attached to this email. Review it once more before sending it to an employer."
          : "Open your TalentKwara CV Studio anytime to download an updated A4 PDF snapshot."
      }</p>`,
    );

    const text = [
      `Your CV is ready, ${firstName}.`,
      "",
      `Here is your confirmed TalentKwara CV${rolePart}—built strictly from facts you reviewed and confirmed.`,
      `Highlighted skills: ${skillsLine}`,
      typeof payload.fitScore === "number" ? `Current profile fit: ${payload.fitScore}/100` : "",
      "",
      hasPdf
        ? "Your A4 PDF CV is attached to this email. Review it once more before sending it to an employer."
        : "Open your TalentKwara CV Studio anytime to download an updated A4 PDF snapshot.",
    ]
      .filter(Boolean)
      .join("\n");

    return { subject, html, text };
  }

  if (kind === "application_pack") {
    const jobLabel = payload.jobTitle || "your selected opportunity";
    const companyLabel = payload.company || "the employer";
    const subject = `Application pack: ${jobLabel} (${companyLabel})`;
    const draftBlock = (payload.messageDraft || "").trim();

    const html = wrapEditorialHtml(
      subject,
      `<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#1b3028;">Application pack for ${escapeHtml(jobLabel)}</h1>
      <p style="margin:0 0 16px;">Hi ${safeFirst}, your application notes${
        payload.attachments?.length ? " and tailored A4 PDF CV" : ""
      } for <strong>${escapeHtml(companyLabel)}</strong> are below so you can apply directly when ready.</p>
      ${
        draftBlock
          ? `<div style="padding:14px 16px;background:#f7f9f6;border:1px solid #dfe6de;border-radius:6px;margin:0 0 16px;white-space:pre-wrap;font-size:14px;color:#1b3028;">${escapeHtml(draftBlock)}</div>`
          : ""
      }
      <p style="margin:0;font-size:13px;color:#805718;background:#fcf3df;padding:12px 14px;border-radius:6px;">Safety reminder: Never pay any recruitment, training, or form fee to apply for a job.</p>`,
    );

    const text = [
      `Application pack for ${jobLabel} (${companyLabel})`,
      "",
      `Hi ${firstName}, your application notes${
        payload.attachments?.length ? " and tailored A4 PDF CV" : ""
      } are ready so you can apply directly.`,
      draftBlock ? `\n--- Draft message ---\n${draftBlock}\n---------------------` : "",
      "",
      "Safety reminder: Never pay any recruitment, training, or form fee to apply for a job.",
    ]
      .filter(Boolean)
      .join("\n");

    return { subject, html, text };
  }

  // Default: "welcome"
  const subject = "Welcome to TalentKwara Career Desk";
  const html = wrapEditorialHtml(
    subject,
    `<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#1b3028;">Welcome to TalentKwara, ${safeFirst}.</h1>
    <p style="margin:0 0 16px;">Your Career Desk workspace is ready. We help Kwara jobseekers turn real work—formal jobs, SIWES, NYSC, freelance projects, or family business support—into honest, well-structured CVs.</p>
    <ul style="margin:0 0 16px;padding-left:20px;color:#1b3028;font-size:14px;">
      <li>Confirm your profile facts one question at a time</li>
      <li>Verify vacancies from WhatsApp posts, web links, or flyers</li>
      <li>Export tailored A4 PDF CVs and track every application</li>
    </ul>
    <p style="margin:0;font-size:14px;color:#627068;">Every claim on your CV stays under your review and control.</p>`,
  );
  const text = [
    `Welcome to TalentKwara, ${firstName}.`,
    "",
    "Your Career Desk workspace is ready. We help Kwara jobseekers turn real work—formal jobs, SIWES, NYSC, freelance projects, or family business support—into honest, well-structured CVs.",
    "",
    "- Confirm your profile facts one question at a time",
    "- Verify vacancies from WhatsApp posts, web links, or flyers",
    "- Export tailored A4 PDF CVs and track every application",
    "",
    "Every claim on your CV stays under your review and control.",
  ].join("\n");

  return { subject, html, text };
}

function mapEmailErrorStatus(code: string | undefined): number {
  switch (code) {
    case "E_VALIDATION_ERROR":
    case "E_FIELD_MISSING":
    case "E_TOO_MANY_RECIPIENTS":
    case "E_TOO_MANY_ATTACHMENTS":
    case "E_SENDER_NOT_VERIFIED":
    case "E_SENDER_DOMAIN_NOT_AVAILABLE":
    case "E_SENDER_DOMAIN_NOT_CONFIGURED":
    case "E_HEADER_NOT_ALLOWED":
    case "E_HEADER_USE_API_FIELD":
    case "E_HEADER_VALUE_INVALID":
    case "E_HEADER_VALUE_TOO_LONG":
    case "E_HEADER_NAME_INVALID":
    case "E_HEADERS_TOO_LARGE":
    case "E_HEADERS_TOO_MANY":
      return 400;
    case "E_RECIPIENT_NOT_ALLOWED":
    case "E_RECIPIENT_PLAN_RESTRICTED":
    case "E_RECIPIENT_SUPPRESSED":
    case "E_ACCOUNT_SUSPENDED":
      return 403;
    case "E_CONTENT_TOO_LARGE":
      return 413;
    case "E_RATE_LIMIT_EXCEEDED":
    case "E_DAILY_LIMIT_EXCEEDED":
      return 429;
    case "E_EMAIL_SENDING_NOT_READY":
      return 503;
    default:
      return 502;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/auth/send-email") return handleAuthEmail(request, env);

    if (request.method === "GET" && (url.pathname === "/health" || url.pathname === "/")) {
      return Response.json({
        ok: true,
        service: "talentkwara-email",
        from: env.EMAIL_FROM || "welcome@talentkwara.biztools.com.ng",
      });
    }

    if (request.method !== "POST") {
      return Response.json({ ok: false, error: "Method not allowed." }, { status: 405 });
    }

    if (!env.EMAIL_WORKER_SECRET) {
      console.error(
        JSON.stringify({ message: "EMAIL_WORKER_SECRET missing on Worker", path: url.pathname }),
      );
      return Response.json(
        { ok: false, error: "Worker secret is not configured." },
        { status: 503 },
      );
    }

    const authHeader = request.headers.get("Authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token || !(await verifyBearerToken(token, env.EMAIL_WORKER_SECRET))) {
      return Response.json({ ok: false, error: "Unauthorized." }, { status: 401 });
    }

    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > MAX_BODY_BYTES) {
      return Response.json({ ok: false, error: "Email payload exceeds 8 MiB limit." }, { status: 413 });
    }

    try {
      const payload = (await request.json()) as SendEmailPayload;
      const to = (payload.to || "").trim();
      if (!EMAIL_RE.test(to)) {
        return Response.json({ ok: false, error: "Valid recipient email is required." }, { status: 400 });
      }
      if (payload.replyTo && !EMAIL_RE.test(payload.replyTo.trim())) {
        return Response.json({ ok: false, error: "Invalid replyTo email address." }, { status: 400 });
      }

      const { subject, html, text } = buildTemplate(payload);
      const attachments: EmailAttachment[] | undefined = payload.attachments?.length
        ? payload.attachments.slice(0, 4).map((att) => ({
            disposition: "attachment",
            filename: att.filename.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 100) || "TalentKwara-CV.pdf",
            type: att.type || "application/pdf",
            content: att.content,
          }))
        : undefined;

      const senderEmail = env.EMAIL_FROM || "welcome@talentkwara.biztools.com.ng";
      const senderName = env.EMAIL_FROM_NAME || "TalentKwara Career Desk";

      const result = await env.EMAIL.send({
        to,
        from: senderName ? { email: senderEmail, name: senderName } : senderEmail,
        subject,
        html,
        text,
        ...(payload.replyTo ? { replyTo: payload.replyTo.trim() } : {}),
        ...(attachments ? { attachments } : {}),
      });

      console.log(
        JSON.stringify({
          message: "email_sent",
          kind: payload.kind || "welcome",
          messageId: result.messageId,
          hasAttachment: Boolean(attachments?.length),
        }),
      );

      return Response.json({
        ok: true,
        messageId: result.messageId,
      });
    } catch (error) {
      if (error instanceof TypeError || error instanceof SyntaxError) {
        return Response.json({ ok: false, error: error.message }, { status: 400 });
      }

      const code =
        error instanceof Error && "code" in error && typeof error.code === "string"
          ? error.code
          : undefined;
      const message = error instanceof Error ? error.message : String(error);

      console.error(
        JSON.stringify({
          message: "email_send_failed",
          code: code || "UNKNOWN",
          error: message,
        }),
      );

      return Response.json(
        {
          ok: false,
          code: code || "EMAIL_SEND_FAILED",
          error:
            code === "E_SENDER_DOMAIN_NOT_AVAILABLE"
              ? "Onboard talentkwara.biztools.com.ng to Cloudflare Email Sending first."
              : message,
        },
        { status: mapEmailErrorStatus(code) },
      );
    }
  },
} satisfies ExportedHandler<Env>;
