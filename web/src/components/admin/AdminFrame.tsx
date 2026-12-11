"use client";

import { usePathname } from "next/navigation";
import { AdminNav } from "@/components/admin/AdminNav";

export function AdminFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const studio =
    pathname === "/admin" ||
    pathname === "/admin/" ||
    pathname.startsWith("/admin/editor");

  if (studio) return <>{children}</>;

  return (
    <div className="admin-shell">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col md:flex-row">
        <AdminNav />
        <div className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</div>
      </div>
    </div>
  );
}
