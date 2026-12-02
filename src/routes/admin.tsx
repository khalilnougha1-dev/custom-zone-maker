import { createFileRoute } from "@tanstack/react-router";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { requireAdmin } from "@/lib/admin-guard";

export const Route = createFileRoute("/admin")({
  // Like /app, this guard needs the account session saved on the device.
  ssr: false,
  head: () => ({ meta: [
    { title: "لوحة المسؤول العامة | SahlaPos" },
    { name: "description", content: "إدارة حسابات واشتراكات SahlaPos للمسؤولين المخولين." },
    { property: "og:title", content: "لوحة المسؤول العامة | SahlaPos" },
    { property: "og:description", content: "إدارة حسابات واشتراكات SahlaPos للمسؤولين المخولين." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: async () => {
    await requireAdmin("/app");
  },
  component: AdminStandalonePage,
});

function AdminStandalonePage() {
  return <AdminPanel Layout={AdminLayout} layoutTitle="لوحة المسؤول العامة" />;
}
