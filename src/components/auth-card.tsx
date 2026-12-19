"use client";

import { useId, useState } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import "./conversation-desk.css";

export function AuthCard({ onSignedIn, compact = false }: { nextPath?: string; onSignedIn?: () => void; compact?: boolean }) {
  const uid = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) { setError("Supabase environment keys are not configured."); return; }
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

  return <div className={`conv-desk ${compact ? "conv-desk-compact" : ""}`}>
    <div className="conv-header"><h2>Sign in with your password</h2></div>
    <p className="conv-hint">Email and SMS codes, account creation, and recovery will be available when the custom Edge Function delivery flow is connected.</p>
    {error && <div className="conv-error" role="alert">{error}</div>}
    {notice && <div className="conv-status" role="status">{notice}</div>}
    <form onSubmit={signIn} className="conv-stage">
      <div className="conv-field"><label className="conv-label" htmlFor={`${uid}-email`}>Email address</label><input id={`${uid}-email`} name="email" type="email" autoComplete="username" required className="conv-input" value={email} onChange={e => setEmail(e.target.value)} /></div>
      <div className="conv-field"><div className="conv-well-row"><label className="conv-label" htmlFor={`${uid}-password`}>Password</label><button type="button" className="conv-btn conv-btn-ghost" aria-pressed={showPassword} aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}<span>{showPassword ? "Hide" : "Show"}</span></button></div><input id={`${uid}-password`} name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required className="conv-input" value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div className="conv-actions"><span className="conv-hint">Your local draft syncs when you sign in.</span><button type="submit" className="conv-btn conv-btn-primary" disabled={busy}>{busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}<span>Sign in</span></button></div>
    </form>
  </div>;
}
