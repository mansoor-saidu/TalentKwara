import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "TalentKwara Career Desk", short_name: "TalentKwara", description: "A career workspace for Kwara talent", id: "/", start_url: "/", scope: "/", display: "standalone", share_target: { action: "/share", method: "POST", enctype: "multipart/form-data", params: { title: "title", text: "text", url: "url" } }, background_color: "#f7faf7", theme_color: "#146747", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
