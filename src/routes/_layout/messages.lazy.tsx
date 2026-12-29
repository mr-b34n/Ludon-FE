import { createLazyFileRoute } from "@tanstack/react-router";
import { MessagesPage } from "@/features/messages/components/MessagesPage";

export const Route = createLazyFileRoute("/_layout/messages")({
    component: MessagesPage,
});
