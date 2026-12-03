import type { Metadata } from "next";
import { Suspense } from "react";
import { StayEditor } from "@/admin/stay-editor";
import { LoadingBlock } from "@/admin/ui";

export const metadata: Metadata = { title: "Edit stay" };

// The stay is picked with ?id=, so this stays one static page however many stays there are.
export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <StayEditor />
    </Suspense>
  );
}
