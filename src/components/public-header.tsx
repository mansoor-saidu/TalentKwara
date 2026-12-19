"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown, Leaf, Menu, X } from "lucide-react";
import "./public-header.css";

const tools = [
  { href: "/upload-resume", label: "Tailor a CV", detail: "Upload, tailor and download without signup" },
  { href: "/get-resume", label: "Get a resume", detail: "Build a CV from your experience" },
  { href: "/close-skill-gap", label: "Close skill gap", detail: "Choose your next skill to learn" },
];
const destinations = [{ href: "/", label: "Home" }, ...tools, { href: "/jobs", label: "Find jobs" }, { href: "/post-job", label: "Post a job" }, { href: "/add-to-ios", label: "Add to iOS" }];

export function PublicHeader({ signedIn = false }: { signedIn?: boolean }) {
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);
  const activeTool = tools.find(item => item.href === pathname);
  useEffect(() => {
    function closeMenus(event: PointerEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (event instanceof PointerEvent && headerRef.current?.contains(event.target as Node)) return;
      headerRef.current?.querySelectorAll("details[open]").forEach(detail => detail.removeAttribute("open"));
    }
    document.addEventListener("pointerdown", closeMenus);
    document.addEventListener("keydown", closeMenus);
    return () => { document.removeEventListener("pointerdown", closeMenus); document.removeEventListener("keydown", closeMenus); };
  }, []);
  return <header className="public-header" ref={headerRef}><div className="container public-header-inner">
    <Link href="/" className="public-brand" aria-label="TalentKwara home"><span className="public-brand-mark"><Leaf size={24} aria-hidden="true" /></span><span className="public-brand-copy"><strong>TalentKwara</strong><small>Careers & opportunities</small></span></Link>
    <nav className="public-desktop-nav" aria-label="Primary navigation">
      <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>Home</Link>
      <details className="public-tools-menu" key={pathname}><summary className={activeTool ? "is-current" : undefined}>Your CV<ChevronDown size={15} aria-hidden="true" /></summary><div className="public-tools-panel">{tools.map(item => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}><span><strong>{item.label}</strong><small>{item.detail}</small></span><ArrowUpRight size={16} aria-hidden="true" /></Link>)}</div></details>
      <Link href="/jobs" aria-current={pathname === "/jobs" ? "page" : undefined}>Find jobs</Link>
      <Link href="/add-to-ios" aria-current={pathname === "/add-to-ios" ? "page" : undefined}>Add to iOS</Link>
    </nav>
    <div className="public-header-actions"><Link className="public-post-job" href="/post-job" aria-current={pathname === "/post-job" ? "page" : undefined}>Post a job<ArrowUpRight size={15} aria-hidden="true" /></Link><Link className="public-account" href={signedIn ? "/app" : "/login"}>{signedIn ? "Workspace" : "Sign in"}</Link></div>
    <details className="public-mobile-nav" key={pathname}><summary aria-label="Open navigation menu"><Menu className="header-menu-open" size={21} aria-hidden="true" /><X className="header-menu-close" size={21} aria-hidden="true" /></summary><nav aria-label="Mobile navigation">{destinations.map(item => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}>{item.label}<ArrowUpRight size={16} aria-hidden="true" /></Link>)}</nav></details>
  </div></header>;
}
