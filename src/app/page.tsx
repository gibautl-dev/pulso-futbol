import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ClipsBoard } from "@/components/ClipsBoard";
import { shouldRedirectToSetPieces } from "@/lib/clips-redirect";

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (shouldRedirectToSetPieces(await searchParams)) redirect("/pelota-parada");
  return (
    <AppShell crumb="Video" crumbCurrent="Biblioteca de clips" path="/" variant="side">
      <Suspense fallback={<p className="text-sm text-[#8A8A98]">Cargando biblioteca…</p>}>
        <ClipsBoard />
      </Suspense>
    </AppShell>
  );
}
