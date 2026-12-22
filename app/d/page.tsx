import type { Metadata } from "next";
import { Dashboard } from "@/components/room/Dashboard";

export const metadata: Metadata = { title: "Taqdimotlar", description: "Interaktiv taqdimotlar: yaratish, tahrirlash va ko'rsatish" };
export const dynamic = "force-dynamic";

export default function Page() {
  return <Dashboard />;
}