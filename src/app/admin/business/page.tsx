import type { Metadata } from "next";
import { BusinessDetails } from "@/admin/business";

export const metadata: Metadata = { title: "Business details" };

export default function Page() {
  return <BusinessDetails />;
}
