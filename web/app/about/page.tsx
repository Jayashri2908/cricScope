import type { Metadata } from "next";
import { AboutView } from "@/components/about/about-view";

export const metadata: Metadata = {
  title: "About the data",
  description:
    "How CricScope is built: the Cricsheet pipeline, coverage caveats, metric definitions and the DuckDB stack behind every number.",
};

export default function AboutPage() {
  return <AboutView />;
}
