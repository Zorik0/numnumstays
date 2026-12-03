import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPage } from "@/admin/auth-pages";

export const metadata: Metadata = { title: "Choose a password" };

export default function Page() {
  return (
    <Suspense>
      <ResetPage />
    </Suspense>
  );
}
