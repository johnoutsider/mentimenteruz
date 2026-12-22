import type { Metadata } from "next";
import { Editor } from "@/components/room/Editor";

export const metadata: Metadata = { title: "Taqdimot muharriri" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Editor id={id} />;
}