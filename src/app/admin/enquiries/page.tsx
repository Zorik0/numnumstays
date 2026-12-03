import type { Metadata } from "next";
import { Enquiries } from "@/admin/enquiries";

export const metadata: Metadata = { title: "Enquiries" };

export default function Page() {
  return <Enquiries />;
}
