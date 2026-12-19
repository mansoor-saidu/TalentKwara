"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PublicHeader } from "@/components/public-header";
import { AuthCard } from "@/components/auth-card";
import "../_home/home.css";
import "./login.css";

export default function LoginPage() {
  const router = useRouter();

  return (
    <div className="tk-login-page">
      <PublicHeader />

      <main className="tk-login-main">
        <div className="container tk-login-grid">
          <div className="tk-hero-copy">
            <h1>Keep your Career Desk across devices.</h1>
            <p className="lead">
              Verify your email to keep your profile, CVs, and job options across devices.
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
