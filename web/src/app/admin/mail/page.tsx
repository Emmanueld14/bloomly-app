import type { Metadata } from "next";
import { RegisteredMail } from "@/components/admin/RegisteredMail";

export const metadata: Metadata = {
  title: "Registered mail",
  robots: { index: false, follow: false },
};

export default function AdminMailPage() {
  return <RegisteredMail />;
}
