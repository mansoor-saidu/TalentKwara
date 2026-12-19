"use client";

import { useId, useState } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { authCallbackUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/client";
import "./conversation-desk.css";
import { PasteButton } from "./paste-button";

export function AuthCard({ nextPath = "/app", onSignedIn, compact = false }: { nextPath?: string; onSignedIn?: () => void; compact?: boolean }) {
  const uid = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState<"code" | "password">("code");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) { setError("Account sign-in is not configured yet."); return; }
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
      setNotice("Signed in. Opening your workspace...");
      onSignedIn?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function emailCode(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) { setError("Account sign-in is not configured yet."); return; }
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (codeSent) {
        const { error: verificationError } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
        if (verificationError) throw verificationError;
        setNotice("Email verified. Opening your workspace...");
        onSignedIn?.();
      } else {
        const redirectTarget = nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? `${authCallbackUrl}?next=${encodeURIComponent(nextPath)}`
          : authCallbackUrl;
        const { error: requestError } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: redirectTarget } });
        if (requestError) throw requestError;
        setCodeSent(true);
        setNotice("Check your email for your one-time code.");
      }
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return <div className={`conv-desk ${compact ? "conv-desk-compact" : ""}`}>
    <div className="conv-header"><h2>{mode === "code" ? "Save your work with email" : "Sign in with your password"}</h2></div>
    <div className="conv-choices"><button type="button" className="conv-btn conv-btn-secondary" aria-pressed={mode === "code"} onClick={() => { setMode("code"); setError(""); }}>Email code</button><button type="button" className="conv-btn conv-btn-secondary" aria-pressed={mode === "password"} onClick={() => { setMode("password"); setError(""); }}>Password</button></div>
    <p className="conv-hint">{mode === "code" ? "New here? An account is created after you verify your email." : "Use your existing account password."}</p>
    {error && <div className="conv-error" role="alert">{error}</div>}
    {notice && <div className="conv-status" role="status">{notice}</div>}
    {mode === "code" ? <form onSubmit={emailCode} className="conv-stage">
      <div className="conv-field"><label className="conv-label" htmlFor={`${uid}-code-email`}>Email address</label><input id={`${uid}-code-email`} type="email" autoComplete="email" required className="conv-input" value={email} onChange={e => { setEmail(e.target.value); setCodeSent(false); }} /></div>
      {codeSent && <div className="conv-field"><div className="tk-field-heading"><label className="conv-label" htmlFor={`${uid}-otp`}>One-time code</label><PasteButton label="one-time code" disabled={busy} onPaste={text => setCode(text.replace(/\s|-/g, "").slice(0, 10))} /></div><input id={`${uid}-otp`} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={10} pattern="[0-9]{6,10}" required className="conv-input" value={code} onChange={e => setCode(e.target.value)} /></div>}
      <div className="conv-actions"><span className="conv-hint">{codeSent ? "Enter the latest code sent to your email." : "We’ll email a code to this address."}</span><button type="submit" className="conv-btn conv-btn-primary" disabled={busy}>{busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}<span>{codeSent ? "Verify and continue" : "Send email code"}</span></button></div>
    </form> : <form onSubmit={signIn} className="conv-stage">
      <div className="conv-field"><label className="conv-label" htmlFor={`${uid}-email`}>Email address</label><input id={`${uid}-email`} name="email" type="email" autoComplete="username" required className="conv-input" value={email} onChange={e => setEmail(e.target.value)} /></div>
      <div className="conv-field"><div className="conv-well-row"><label className="conv-label" htmlFor={`${uid}-password`}>Password</label><button type="button" className="conv-btn conv-btn-ghost" aria-pressed={showPassword} aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}<span>{showPassword ? "Hide" : "Show"}</span></button></div><input id={`${uid}-password`} name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required className="conv-input" value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div className="conv-actions"><span className="conv-hint">Your local draft syncs when you sign in.</span><button type="submit" className="conv-btn conv-btn-primary" disabled={busy}>{busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}<span>Sign in</span></button></div>
    </form>}
  </div>;
}
