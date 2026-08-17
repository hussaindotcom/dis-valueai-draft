import { createFileRoute } from "@tanstack/react-router";

import { GoldenPathCanvas } from "@/features/workflow/GoldenPathCanvas";

export const Route = createFileRoute("/workflows/golden-paths/$slug")({
  head: () => ({
    meta: [{ title: "Golden path — Orchestra" }],
  }),
  component: GoldenPathView,
});

function GoldenPathView() {
  const { slug } = Route.useParams();
  return <GoldenPathCanvas goldenPathSlug={slug} />;
}
