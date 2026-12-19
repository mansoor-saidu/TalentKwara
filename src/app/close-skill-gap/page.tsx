import type { Metadata } from "next";
import { JourneyPage } from "../_home/journey-page";

export const metadata: Metadata = {
  title: "Close skill gap | TalentKwara",
  description: "Compare your confirmed skills with job requirements and choose what to learn next.",
};

export default function CloseSkillGapPage() {
  return <JourneyPage journey="gap" />;
}
