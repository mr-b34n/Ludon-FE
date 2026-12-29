import { createLazyFileRoute } from "@tanstack/react-router";
import { SquadPage } from "@/features/squad/components/SquadPage";

export const Route = createLazyFileRoute("/_layout/squad")({
    component: SquadPage,
});
