import { createFileRoute, redirect } from "@tanstack/react-router";

// Accounts are created by the admin when he generates an app code; nobody signs up alone.
export const Route = createFileRoute("/signup")({
  beforeLoad: () => { throw redirect({ to: "/login" }); },
  component: () => null,
});
