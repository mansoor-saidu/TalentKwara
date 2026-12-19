"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Leaf } from "lucide-react";
import { AuthCard } from "@/components/auth-card";
import "../_home/home.css";

export default function LoginPage() {
  const router = useRouter();

  return (
    <div>
      <header className="tk-nav-slab">
        <div className="container tk-nav-inner">
          <Link href="/" className="tk-wordmark" aria-label="TalentKwara home">
            <span className="tk-wordmark-mark" aria-hidden="true">
              <Leaf size={18} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span>TalentKwara</span>
          </Link>

          <nav className="tk-nav-links" aria-label="Primary">
            <Link href="/" className="tk-nav-link">
              Home
            </Link>
            <Link href="/app" className="tk-nav-cta">
              Preview workspace
            </Link>
          </nav>
        </div>
      </header>

      <main className="tk-login-main">
        <div className="container tk-login-grid">
          <div className="tk-hero-copy">
            <h1>Keep your Career Desk across devices.</h1>
            <p className="lead">
              Sign in with your password to store your profile, CVs, and tracked applications in Supabase.
            </p>
          </div>

          <div>
            <AuthCard
              nextPath="/app"
              onSignedIn={() => {
                router.push("/app");
                router.refresh();
              }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
