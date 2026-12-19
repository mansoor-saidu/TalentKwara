import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowUpFromLine, Laptop, Share2, Smartphone } from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import { siteUrl } from "@/lib/site";
import { CopyHandoffButton, InstallPromptButton } from "./install-actions";
import "../_home/home.css";
import "../_home/redesign.css";
import "./install.css";

export const metadata: Metadata = {
  title: "Install TalentKwara | iPhone, Android & Desktop",
  description:
    "Install the TalentKwara web app on iPhone, Android, or desktop and save job links safely to your bookmarks.",
};

export default async function InstallAppPage() {
  const host = (await headers()).get("host") || "";
  const localPreview = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  const siteHost = new URL(siteUrl).host;
  const handoffPrefix = `${siteUrl}/share?to=bookmarks&text=`;
  const appleShortcutUrl = process.env.NEXT_PUBLIC_APPLE_SHORTCUT_URL?.trim() || "";

  return (
    <div className="tk-new-home">
      <PublicHeader />
      <main className="container app-install">
        <header className="app-install-intro">
          <Smartphone size={32} aria-hidden="true" />
          <h1>
            Your Career Desk.
            <br />
            On every device.
          </h1>
          <p>
            Install TalentKwara on your phone or computer for quick access to your CV, saved jobs, and application follow-ups.
          </p>
          <InstallPromptButton />
          {localPreview && (
            <p className="app-install-notice">
              You’re viewing a local preview. Open <a href={siteUrl}>{siteHost}</a> on your phone or computer to install the published web app.
            </p>
          )}
        </header>

        <section id="install-platforms" className="app-install-grid" aria-label="Installation steps by device">
          <article className="app-install-card" aria-labelledby="install-iphone-title">
            <div className="app-install-card-head">
              <Smartphone size={22} aria-hidden="true" />
              <h2 id="install-iphone-title">iPhone &amp; iPad</h2>
            </div>
            <ol>
              <li>
                <span>1</span>
                <div>
                  <h3>Open in Safari</h3>
                  <p>
                    Visit <a href={siteUrl}>{siteHost}</a> in Safari on your iPhone or iPad.
                  </p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <h3>
                    Tap Share <ArrowUpFromLine size={17} aria-hidden="true" />
                  </h3>
                  <p>Open Safari’s Share menu from the address bar or page menu.</p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <h3>Choose Add to Home Screen</h3>
                  <p>Keep <strong>Open as Web App</strong> turned on if shown, then tap <strong>Add</strong>.</p>
                </div>
              </li>
            </ol>
            <a
              className="app-install-source"
              href="https://support.apple.com/guide/iphone/iphea86e5236/ios"
              target="_blank"
              rel="noreferrer"
            >
              Apple’s Home Screen guide
            </a>
          </article>

          <article className="app-install-card" aria-labelledby="install-android-title">
            <div className="app-install-card-head">
              <Smartphone size={22} aria-hidden="true" />
              <h2 id="install-android-title">Android</h2>
            </div>
            <ol>
              <li>
                <span>1</span>
                <div>
                  <h3>Open in Chrome</h3>
                  <p>
                    Visit <a href={siteUrl}>{siteHost}</a> in Chrome on Android.
                  </p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <h3>Install app</h3>
                  <p>Tap <strong>Install TalentKwara</strong> above, or open Chrome’s menu and choose <strong>Install app</strong> / <strong>Add to Home screen</strong>.</p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <h3>Share jobs straight in</h3>
                  <p>Once installed, choose <strong>TalentKwara</strong> from Android’s system Share menu on any job link or post.</p>
                </div>
              </li>
            </ol>
          </article>

          <article className="app-install-card" aria-labelledby="install-desktop-title">
            <div className="app-install-card-head">
              <Laptop size={22} aria-hidden="true" />
              <h2 id="install-desktop-title">Desktop</h2>
            </div>
            <ol>
              <li>
                <span>1</span>
                <div>
                  <h3>Chrome or Microsoft Edge</h3>
                  <p>Click the install icon in the right side of the address bar, then confirm <strong>Install</strong>.</p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <h3>Safari on Mac</h3>
                  <p>Open <a href={siteUrl}>{siteHost}</a> in Safari and choose <strong>File → Add to Dock</strong>.</p>
                </div>
              </li>
            </ol>
          </article>
        </section>

        <section className="app-install-sharing" aria-labelledby="share-shortcut-title">
          <div className="app-install-card-head">
            <Share2 size={22} aria-hidden="true" />
            <h2 id="share-shortcut-title">Save jobs from the iPhone Share Sheet</h2>
          </div>
          <p>
            On iPhone, Home Screen web apps don’t appear in the system Share Sheet automatically. You can add a lightweight Apple Shortcut that hands any shared job link or post straight to your TalentKwara bookmarks in Safari—<strong>without embedding your login token</strong> inside the Shortcut.
          </p>
          {appleShortcutUrl ? (
            <div className="app-install-shortcut-bar">
              <a className="install-cta" href={appleShortcutUrl} target="_blank" rel="noreferrer">
                Add iPhone Share Shortcut
              </a>
              <CopyHandoffButton url={handoffPrefix} />
            </div>
          ) : (
            <div className="app-install-shortcut-box">
              <p className="app-install-shortcut-note">
                Create the 3-step Share Sheet Shortcut in Apple’s <strong>Shortcuts</strong> app (no personal token required):
              </p>
              <ol>
                <li>Create a new Shortcut named <strong>Save to TalentKwara</strong>, open its info menu, and turn on <strong>Show in Share Sheet</strong> for <strong>URLs</strong> and <strong>Text</strong>.</li>
                <li>Add the <strong>URL Encode</strong> action and set its input to <strong>Shortcut Input</strong>.</li>
                <li>
                  Add the <strong>Open URLs</strong> action using the handoff link below, placing <strong>URL Encoded Text</strong> right at the end:
                </li>
              </ol>
              <div className="app-install-handoff-row">
                <code>{handoffPrefix}</code>
                <CopyHandoffButton url={handoffPrefix} />
              </div>
            </div>
          )}
          <p className="app-install-footnote">
            Prefer not to set up a Shortcut? Paste any job link or upload a flyer anytime on <Link href="/post-job">Post a job</Link> or inside your <Link href="/app">Workspace</Link>.
          </p>
        </section>
      </main>
    </div>
  );
}
