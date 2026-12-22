import type { Metadata, Viewport } from "next";
import { Audience } from "@/components/live/Audience";

export const metadata: Metadata = {
  title: "Qatnashish — ENAEE Bosh Assambleyasi",
  description: "Taqdimot savollariga telefoningizdan javob bering",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0d2d6b",
};

export const dynamic = "force-dynamic";

export default function JoinPage() {
  return <Audience />;
}
