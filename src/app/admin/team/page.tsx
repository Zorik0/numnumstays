import type { Metadata } from "next";
import { Team } from "@/admin/team";

export const metadata: Metadata = { title: "Team and email" };

export default function Page() {
  return <Team />;
}
