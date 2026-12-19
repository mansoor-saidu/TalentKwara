import { siteUrl } from "@/lib/site";
import type { Metadata } from "next";
import { Cormorant_Garamond, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-cormorant-garamond",
});
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--font-ibm-plex-sans" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], display: "swap", variable: "--font-ibm-plex-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  openGraph: { type: "website", siteName: "TalentKwara", url: siteUrl },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "TalentKwara", statusBarStyle: "default" },
  icons: { apple: "/icon-192.png" },
  title: "TalentKwara | Honest CVs and local job fit for Kwara talent",
  description:
    "Build a truthful CV one question at a time, verify WhatsApp or web vacancies, and see clear skill fit for Kwara and Nigeria remote roles.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${plexSans.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
