import { siteUrl } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowUpFromLine, Smartphone } from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import "../_home/home.css";
import "../_home/redesign.css";
import "./install.css";

export const metadata: Metadata = {
  title: "Add to iOS | TalentKwara",
  description: "Add TalentKwara to your iPhone Home Screen and learn how native job sharing is installed.",
};

export default async function AddToIosPage() {
  const host = (await headers()).get("host") || "";
  const localPreview = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  return <div className="tk-new-home">
    <PublicHeader />
    <main className="container ios-install">
      <header className="ios-install-intro"><Smartphone size={32} aria-hidden="true" /><h1>Your Career Desk.<br />On your iPhone.</h1><p>Add TalentKwara to your Home Screen for easy access to your CV, jobs, and next steps.</p><a href="#ios-install-title" className="ios-install-back">Show installation steps</a></header>
      <section className="ios-install-steps" aria-labelledby="ios-install-title">
        <h2 id="ios-install-title">Add to iOS</h2>
        {localPreview && <p className="ios-install-notice">You’re viewing a local preview. Open <a href={siteUrl}>talentkwara.mtechit.xyz</a> on your iPhone to install it.</p>}
        <ol>
          <li><span>1</span><div><h3>Open TalentKwara in Safari</h3><p>Visit <a href={siteUrl}>talentkwara.mtechit.xyz</a> on your iPhone.</p></div></li>
          <li><span>2</span><div><h3>Tap Share <ArrowUpFromLine size={18} aria-hidden="true" /></h3><p>Depending on your Safari layout, open the page menu first.</p></div></li>
          <li><span>3</span><div><h3>Choose Add to Home Screen</h3><p>If it’s missing, scroll to Edit Actions and add it.</p></div></li>
          <li><span>4</span><div><h3>Keep Open as Web App on</h3><p>If shown, leave this enabled, then tap Add. Look for TalentKwara on your Home Screen.</p></div></li>
        </ol>
        <a className="ios-install-source" href="https://support.apple.com/guide/iphone/iphea86e5236/ios" target="_blank" rel="noreferrer">Apple’s installation guide</a>
      </section>
      <section className="ios-install-sharing" aria-labelledby="ios-sharing-title"><h2 id="ios-sharing-title">Want to share a job into TalentKwara?</h2><p>The iPhone Share menu needs the native TalentKwara app. A Home Screen installation gives you quick access to the website; it does not add the native Share Extension.</p><p>The native app is not available through TestFlight or the App Store yet. For now, paste a job link into <Link href="/post-job">Post a job</Link>.</p>
        <details><summary>Install the native app for development</summary><ol><li>On a Mac with full Xcode, open <code>native/ios/TalentKwara.xcodeproj</code>.</li><li>Select your signing team for the app and Share Extension. Register the bundle IDs and App Group shown in <code>native/README.md</code>.</li><li>Set <code>TALENTKWARA_BASE_URL</code> to your published HTTPS website.</li><li>Select the TalentKwara app scheme and a connected iPhone running iOS 17 or later, then choose Run. Follow any device pairing or Developer Mode steps Xcode requires.</li><li>In Safari, share a job link. In the app row, choose More and enable TalentKwara if it is not already visible.</li></ol><p>This requires building and signing the app. There is no downloadable native installation linked here yet.</p></details>
      </section>
    </main>
  </div>;
}
