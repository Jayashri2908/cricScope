import { PlayerProfileView } from "@/components/pages/player/PlayerProfileView";
import { PlayerSkeleton } from "@/components/pages/player/PlayerSkeleton";
import { Suspense } from "react";

export const metadata = {
  title: "Player profile",
  description:
    "Career statistics, phase splits and recent form for every player in the Cricsheet T20 database.",
};

export default function PlayerPage() {
  return (
    <Suspense fallback={<PlayerSkeleton />}>
      <PlayerProfileView />
    </Suspense>
  );
}
