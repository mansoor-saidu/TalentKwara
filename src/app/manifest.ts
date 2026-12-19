import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "TalentKwara Career Desk", short_name: "TalentKwara", description: "A career workspace for Kwara talent", start_url: "/app", display: "standalone", background_color: "#f7faf7", theme_color: "#146747", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
