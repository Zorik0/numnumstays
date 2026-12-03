import type { Metadata } from "next";
import { StaysList } from "@/admin/stays-list";

export const metadata: Metadata = { title: "Stays" };

export default function Page() {
  return <StaysList />;
}
