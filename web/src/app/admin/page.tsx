import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioApp } from "@/components/admin/StudioApp";

export const metadata: Metadata = {
  title: "Studio",
  robots: { index: false, follow: false },
};

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<p className="studio-gate">Opening the studio…</p>}>
      <StudioApp mode="desk" />
    </Suspense>
  );
}
