"use client";
import { cloneElement, isValidElement, useId, type ReactElement } from "react";
import { PasteButton } from "./paste-button";
import { LoaderCircle, X, CheckCircle2, AlertCircle, Inbox, type LucideIcon } from "lucide-react";
export function Button({ children, variant = "primary", busy, className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; busy?: boolean }) { return <button className={`button ${variant} ${className}`} {...props} disabled={props.disabled || busy}>{busy && <LoaderCircle size={17} className="spin" />}{children}</button>; }
export function Empty({ icon: Icon = Inbox, title, children, action }: { icon?: LucideIcon; title: string; children: React.ReactNode; action?: React.ReactNode }) { return <div className="empty"><Icon size={30} strokeWidth={1.4} /><h3>{title}</h3><p>{children}</p>{action}</div>; }
export function Field({ label, children, help, onPasteText }: { label: string; children: React.ReactNode; help?: string; onPasteText?: (text: string) => void }) {
  const uid = useId();
  if (!onPasteText || !isValidElement(children)) return <label className="field"><span>{label}</span>{children}{help && <small>{help}</small>}</label>;
  const child = children as ReactElement<{ id?: string }>;
  const id = child.props.id || uid;
  return <div className="field"><div className="tk-field-heading"><label htmlFor={id}>{label}</label><PasteButton label={label} onPaste={onPasteText} /></div>{cloneElement(child, { id })}{help && <small>{help}</small>}</div>;
}
export function Tag({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "green" | "amber" | "blue" }) { return <span className={`tag ${tone}`}>{children}</span>; }
export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warning" | "success" }) { return <div className={`notice ${tone}`}>{tone === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}<div>{children}</div></div>; }
export function Toast({ text, error, close }: { text: string; error?: boolean; close: () => void }) { return <div className={`toast ${error ? "error" : ""}`} role={error ? "alert" : "status"}>{error ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />}<span>{text}</span><button className="icon-button" aria-label="Dismiss message" onClick={close}><X size={17} /></button></div>; }
export function PageTitle({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) { return <div className="page-title"><div><h1>{title}</h1><p>{description}</p></div>{action}</div>; }
export function formatDate(date: string | null) { if (!date) return "Not stated"; const d = new Date(date); return Number.isFinite(d.getTime()) ? d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : date; }
