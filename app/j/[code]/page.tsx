import type { Metadata, Viewport } from "next";
import { Phone } from "@/components/room/Phone";

export const metadata: Metadata = { title: "Qatnashish", description: "Taqdimot savollariga telefoningizdan javob bering" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0d2d6b" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Phone code={code} />;
}