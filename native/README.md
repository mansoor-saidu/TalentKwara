# Share jobs into TalentKwara

The web implementation accepts shared job URLs/text through `POST /share`, keeps a small draft in a 10-minute HttpOnly cookie, and opens `/post-job` for review. It does not automatically fetch, publish, or apply to a job. The review cookie is size-limited, so long shared text is truncated; paste the full announcement in the review field if needed.

## Android: installed PWA

Deploy the Next.js app on HTTPS, open it in Android Chrome, and install it. The manifest registers a POST share target for title/text/URL. After installation, use another app’s Share menu and select TalentKwara. Check the source, extract it, and review it using the existing importer. Browser/OS support varies; this has unit-test coverage and server route validation, not a physical-device certification. Plain Safari home-screen installations on iPhone do not receive this feature.

## iOS: native source integration

`ios/` contains a SwiftUI companion, a native Share Extension controller, an App Group file queue, and a SaveJob App Intent. The supplied Xcode project is ready to configure and build, but is **not an installed or signed iOS app**. This machine only has Apple command-line tools, not full Xcode; no native build has been claimed.

1. Open `ios/TalentKwara.xcodeproj` in full Xcode. It already contains the SwiftUI **TalentKwara** app and embedded **TalentKwaraShare** extension targets; `SharedJobQueue.swift` belongs to both.
2. Select your signing team for both targets. Register unique bundle IDs based on `ng.talentkwara.career` and `ng.talentkwara.career.share`, plus an App Group. Replace `group.ng.talentkwara.career` in the source and shared entitlements with the registered group.
3. Set the host app build setting `TALENTKWARA_BASE_URL` to the deployed HTTPS origin. It defaults to `https://talentkwara.mtechit.xyz`; override it if you deploy another origin.
4. Select the **TalentKwara** scheme and an iPhone/iOS 17+ destination, then build and install. The extension is embedded by the supplied Copy Files phase and target dependency.
5. Share a URL or plain text from Safari or a job app. The extension queues it on the device, including offline. Open TalentKwara and tap the pending job to review it. The item remains until you delete it; a network error does not remove a lead.
6. Check Shortcuts for **Save job to TalentKwara**. App Intents register with the installed app; no shared token or iCloud Shortcut is bundled.

From a machine with full Xcode selected, the unsigned simulator check is:

```sh
xcodebuild -project ios/TalentKwara.xcodeproj -scheme TalentKwara -sdk iphonesimulator -configuration Debug CODE_SIGNING_ALLOWED=NO build
```

The extension saves locally and does not assume Apple allows an extension to force-open its containing app. Device validation and a signed App Store/TestFlight build remain release work.

## Android native alternative

Open the supplied `android/` Gradle project in Android Studio. It includes a launcher Activity, `ACTION_SEND` intent filter, resources, application manifest, and app/root build configuration. Supply `talentkwaraBaseUrl` in `gradle.properties` (or via `-P`) with your HTTPS deployment origin. The default is `https://talentkwara.mtechit.xyz`; an empty value shows setup guidance.

The pinned toolchain is AGP 8.7.3, Kotlin 2.1.10, Gradle 8.9, JDK 17, Android SDK 35. This machine has Android SDK 36/36.1 and JDK 21; the pinned project needs SDK 35 and JDK 17 selected, and Gradle is not installed; no APK build is claimed. A Gradle wrapper binary was not downloaded into the repository. Use Android Studio's Gradle configuration or an installed Gradle 8.9:

```sh
cd android
gradle wrapper --gradle-version 8.9
./gradlew -PtalentkwaraBaseUrl=https://your-host assembleDebug
```

Install `app/build/outputs/apk/debug/app-debug.apk` on an Android device to test launcher and Share menu behavior. App signing and Play Store distribution require your release credentials. The Activity opens only the configured HTTPS host inside its WebView; external navigation is blocked, and no native JavaScript bridge is exposed. The PWA is still the lighter deployment option.

## Ingest API and data boundaries

`POST /api/jobs/ingest` accepts `{ url, rawText, title }` and delegates to the existing safe importer. It uses the current cookie-scoped workspace, rate limits, SSRF protection, source deduplication, evidence extraction, and review queue. No admin credentials belong in a Shortcut or native source. It is not a public bearer-token API: native companions use the `/share` review handoff so credentials are not embedded in extension bundles. If a future native app calls ingest directly across origins, add explicit per-user token validation first.

Provider login walls can prevent server parsing. The ingest adapter retries available shared text after supported source-fetch failures, while preserving the original source as a text note. The review form also supports pasting text or the existing flyer/media upload as a fallback. Screenshots are not declared as an OS share target in this first version.

References: [Chrome Share Target](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target), [Apple extension keys](https://developer.apple.com/library/archive/documentation/General/Reference/InfoPlistKeyReference/Articles/AppExtensionKeys.html).
