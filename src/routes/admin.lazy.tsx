import { createLazyFileRoute } from "@tanstack/react-router";
import { AdminDashboardPage } from "@/features/admin/components/AdminDashboardPage";

export const Route = createLazyFileRoute("/admin")({
    component: AdminDashboardPage,
});
