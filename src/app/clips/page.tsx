import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { ClipsBoard } from "@/components/ClipsBoard";

export default function ClipsPage() {
  return (
    <AppShell crumb="Video etiquetado" crumbCurrent="Biblioteca de clips" path="/clips" variant="side">
      <Suspense fallback={<p className="text-sm text-[#8A8A98]">Cargando biblioteca…</p>}>
        <ClipsBoard />
      </Suspense>
    </AppShell>
  );
}
