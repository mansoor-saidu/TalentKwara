"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PublicHeader } from "@/components/public-header";
import { AuthCard } from "@/components/auth-card";
import "../_home/home.css";
import "./login.css";

function safeNext(raw: string | null) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/app";
  return raw;
}

export default function LoginPage() {
  const router = useRouter();
  const [nextPath, setNextPath] = useState("/app");

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("next");
    setNextPath(safeNext(param));
  }, []);

  return (
    <div className="tk-login-page">
      <PublicHeader />

      <main className="tk-login-main">
        <div className="container tk-login-grid">
          <div className="tk-hero-copy">
            <h1>Keep your Career Desk across devices.</h1>
            <p className="lead">
              {nextPath.includes("shared=1")
                ? "Sign in to finish saving your shared job link to your bookmarks."
                : "Verify your email to keep your profile, CVs, and job options across devices."}
            </p>
          </div>

          <div>
            <AuthCard
              nextPath={nextPath}
              onSignedIn={() => {
                router.push(nextPath);
                router.refresh();
              }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
