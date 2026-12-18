import { createFileRoute } from "@tanstack/react-router";
import { paginaMeta } from "@/lib/seo";

export const Route = createFileRoute("/admin")({
  head: () => paginaMeta({ titulo: "Admin", caminho: "/admin", noindex: true }),
});
