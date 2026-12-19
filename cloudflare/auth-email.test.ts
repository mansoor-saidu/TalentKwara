import { describe, expect, it, vi } from "vitest";
import { Webhook } from "standardwebhooks";
import { authEmailRecipients, buildAuthEmail, handleAuthEmail, verifyAuthEmail } from "./auth-email";

// Public fixture key and codes; never real credentials.
const secret = `whsec_${btoa("talentkwara-public-test-key-123456")}`;
const event = { user: { email: "candidate@example.com", new_email: "" }, email_data: { token: "123456", email_action_type: "signup" as const } };
function signed(body = JSON.stringify(event), timestamp = new Date()) {
  const id = "fixture-message";
  return { body, headers: { "webhook-id": id, "webhook-timestamp": String(Math.floor(timestamp.getTime() / 1000)), "webhook-signature": new Webhook(secret).sign(id, timestamp, body) } };
}
function environment(send = vi.fn().mockResolvedValue({})) {
  return { SEND_EMAIL_HOOK_SECRET: `v1,${secret}`, EMAIL_FROM: "welcome@talentkwara.biztools.com.ng", EMAIL_FROM_NAME: "TalentKwara Career Desk", EMAIL: { send } } as unknown as Parameters<typeof handleAuthEmail>[1];
}
function request(fixture = signed()) { return new Request("https://email.example/auth/send-email", { method: "POST", ...fixture }); }

describe("Cloudflare auth email hook", () => {
  it("accepts Supabase versioned secrets and empty optional new-email fields", () => {
    const { body, headers } = signed();
    expect(verifyAuthEmail(body, headers, `v1,${secret}`).email_data.token).toBe("123456");
  });
  it("rejects changed payloads and expired signatures before delivery", async () => {
    const fixture = signed();
    const send = vi.fn();
    expect((await handleAuthEmail(request({ ...fixture, body: fixture.body.replace("123456", "654321") }), environment(send))).status).toBe(401);
    expect((await handleAuthEmail(request(signed(undefined, new Date(Date.now() - 600_000))), environment(send))).status).toBe(401);
    expect(send).not.toHaveBeenCalled();
  });
  it("delivers a branded plain-text and HTML code and acknowledges success", async () => {
    const send = vi.fn().mockResolvedValue({});
    const response = await handleAuthEmail(request(), environment(send));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({});
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: "candidate@example.com", text: expect.stringContaining("123456"), html: expect.stringContaining("123456") }));
    expect(send.mock.calls[0][0].html).not.toContain("supabase");
    expect(send.mock.calls[0][0].html).not.toContain("href=");
  });
  it("reports delivery failures so the caller can retry", async () => {
    const send = vi.fn().mockRejectedValue(new Error("provider unavailable"));
    expect((await handleAuthEmail(request(), environment(send))).status).toBe(502);
  });
  it("requires configuration and rejects unsupported methods and oversized requests", async () => {
    expect((await handleAuthEmail(new Request("https://email.example/auth/send-email"), environment())).status).toBe(405);
    expect((await handleAuthEmail(request(), { ...environment(), SEND_EMAIL_HOOK_SECRET: "" })).status).toBe(503);
    expect((await handleAuthEmail(new Request("https://email.example/auth/send-email", { method: "POST", body: "x".repeat(131073) }), environment())).status).toBe(413);
  });
  it("keeps both secure email-change codes with their intended recipients", () => {
    const changed = { user: { email: "old@example.com", new_email: "new@example.com" }, email_data: { token: "123456", token_new: "654321", token_hash_new: "fixture", email_action_type: "email_change" as const } };
    expect(authEmailRecipients(changed)).toEqual([{ to: "old@example.com", code: "123456" }, { to: "new@example.com", code: "654321" }]);
    expect(authEmailRecipients({ ...changed, email_data: { ...changed.email_data, token_hash_new: "" } })).toEqual([{ to: "new@example.com", code: "654321" }]);
    expect(() => buildAuthEmail("<script>", "signup")).toThrow();
  });
});
