import { Deck } from "@/components/Deck";
import { title } from "@/slides/config";

export const metadata = { title };

// Sahifa brauzerda keshlanmasin: taqdimot yangilangach eski nusxa ko'rinib qolmaydi.
export const dynamic = "force-dynamic";

export default function Page() {
  return <Deck />;
}
