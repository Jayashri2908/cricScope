import { CompareSkeleton } from "@/components/pages/compare/CompareSkeleton";
import { CompareView } from "@/components/pages/compare/CompareView";
import { Suspense } from "react";

export const metadata = {
  title: "Compare players",
  description:
    "Compare up to three T20 players side by side across runs, average, strike rate, wickets and economy.",
};

export default function ComparePage() {
  return (
    <Suspense fallback={<CompareSkeleton />}>
      <CompareView />
    </Suspense>
  );
}
