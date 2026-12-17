import { Suspense } from "react";
import { DataGate } from "@/components/DataGate";
import { TeamsSkeleton, TeamsView } from "@/components/pages/teams/TeamsView";

export const metadata = {
  title: "Teams",
  description:
    "Team profiles across T20 internationals and franchise leagues: records, win rates, leading run scorers, wicket takers and recent results.",
};

export default function TeamsPage() {
  return (
    <DataGate label="Loading the team database">
      <Suspense fallback={<TeamsSkeleton />}>
        <TeamsView />
      </Suspense>
    </DataGate>
  );
}
