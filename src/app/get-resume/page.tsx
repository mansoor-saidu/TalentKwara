import type { Metadata } from "next";
import { JourneyPage } from "../_home/journey-page";

export const metadata: Metadata = {
  title: "Get a resume | TalentKwara",
  description: "Build a truthful CV from your experience, with an old CV or from scratch.",
};

export default function GetResumePage() {
  return <JourneyPage journey="get" />;
}
