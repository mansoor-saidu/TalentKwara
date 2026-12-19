import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { Hepta_Slab } from "next/font/google";

const heptaSlab = Hepta_Slab({
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
  variable: "--font-hepta-slab",
});

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  title: "TalentKwara | Honest CVs and local job fit for Kwara talent",
  description:
    "Build a truthful CV one question at a time, verify WhatsApp or web vacancies, and see clear skill fit for Kwara and Nigeria remote roles.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${heptaSlab.variable}`}>
      <body>{children}</body>
    </html>
  );
}
