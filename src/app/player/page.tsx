import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { PlayerBoard } from "@/components/PlayerBoard";

export default function PlayerPage() {
  return (
    <AppShell crumb="Video etiquetado" crumbCurrent="Reproductor" path="/player" variant="rail">
      <Suspense fallback={<p className="text-sm text-[#8A8A98]">Cargando reproductor…</p>}>
        <PlayerBoard />
      </Suspense>
    </AppShell>
  );
}
