import type { Metadata, Viewport } from "next";
import { JoinForm } from "@/components/room/Phone";

export const metadata: Metadata = { title: "Taqdimotga qo'shilish" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0d2d6b" };

export default function Page() {
  return <JoinForm />;
}