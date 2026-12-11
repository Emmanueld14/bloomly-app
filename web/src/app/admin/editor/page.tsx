import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioApp } from "@/components/admin/StudioApp";

export const metadata: Metadata = {
  title: "Editor",
  robots: { index: false, follow: false },
};

export default function StudioEditorPage() {
  return (
    <Suspense fallback={<p className="studio-gate">Opening the editor…</p>}>
      <StudioApp mode="editor" />
    </Suspense>
  );
}
