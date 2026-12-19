import type { Metadata } from "next";
import "./workspace.css";

export const metadata: Metadata = {
  title: "Career Desk Workspace | TalentKwara",
  description:
    "Guided conversational CV builder, vacancy importer, skill-fit rubric, and application tracker for Kwara talent.",
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
