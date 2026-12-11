import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminFrame } from "@/components/admin/AdminFrame";
import "@/components/admin/studio.css";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthGate>
      <AdminFrame>{children}</AdminFrame>
    </AdminAuthGate>
  );
}
