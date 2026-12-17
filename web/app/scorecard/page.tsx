import { Suspense } from "react";
import { DataGate } from "@/components/DataGate";
import { ScorecardSkeleton } from "@/components/pages/scorecard/ScorecardSkeleton";
import { ScorecardView } from "@/components/pages/scorecard/ScorecardView";

export const metadata = {
  title: "Match scorecard",
  description:
    "Ball-by-ball scorecards for T20 matches: innings, batting, bowling, fall of wickets and partnerships.",
};

export default function ScorecardPage() {
  return (
    <DataGate label="Loading the match database">
      <Suspense fallback={<ScorecardSkeleton />}>
        <ScorecardView />
      </Suspense>
    </DataGate>
  );
}
