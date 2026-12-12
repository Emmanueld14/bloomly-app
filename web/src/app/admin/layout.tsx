import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import "@/components/admin/studio.css";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminAuthGate>{children}</AdminAuthGate>;
}
