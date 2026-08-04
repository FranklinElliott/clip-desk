import { createFileRoute } from "@tanstack/react-router";
import { ClipDesk } from "@/components/ClipDesk";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return <ClipDesk />;
}
