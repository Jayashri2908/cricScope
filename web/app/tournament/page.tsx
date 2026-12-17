import { Suspense } from "react";
import { DataGate } from "@/components/DataGate";
import {
  TournamentSkeleton,
  TournamentView,
} from "@/components/pages/tournament/TournamentView";

export const metadata = {
  title: "Tournament report",
  description:
    "Tournament reports for T20 World Cups and franchise leagues: run leaders, wicket takers, phase scoring, standings, venues and matches.",
};

export default function TournamentPage() {
  return (
    <DataGate label="Loading the tournament database">
      <Suspense fallback={<TournamentSkeleton />}>
        <TournamentView />
      </Suspense>
    </DataGate>
  );
}
