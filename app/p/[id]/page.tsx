import type { Metadata } from "next";
import { Show } from "@/components/room/Show";

export const metadata: Metadata = { title: "Taqdimot" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Show id={id} announce />;
}