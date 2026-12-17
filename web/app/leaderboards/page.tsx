import { LeaderboardsSkeleton } from "@/components/pages/leaderboards/LeaderboardsSkeleton";
import { LeaderboardsView } from "@/components/pages/leaderboards/LeaderboardsView";
import { Suspense } from "react";

export const metadata = {
  title: "Leaderboards",
  description:
    "Career leaderboards across men's T20 internationals and five franchise leagues: runs, average, strike rate and wickets.",
};

export default function LeaderboardsPage() {
  return (
    <Suspense fallback={<LeaderboardsSkeleton />}>
      <LeaderboardsView />
    </Suspense>
  );
}
