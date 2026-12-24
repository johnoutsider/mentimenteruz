import type { Metadata, Viewport } from "next";
import { Phone } from "@/components/room/Phone";

export const metadata: Metadata = { title: "Qatnashish", description: "Taqdimot savollariga telefoningizdan javob bering" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0d2d6b" };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ s?: string }> }) {
  const { code } = await params;
  const s = Number((await searchParams).s);
  return <Phone code={code} slideId={Number.isInteger(s) && s > 0 ? s : undefined} />;
}