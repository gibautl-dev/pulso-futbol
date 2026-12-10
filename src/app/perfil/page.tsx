import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { PerfilBoard } from "@/components/PerfilBoard";

export default function PerfilPage() {
  return (
    <AppShell crumb="Ficha de arquero" crumbCurrent="Ficha de jugador" path="/perfil" variant="rail">
      <Suspense fallback={<p className="text-sm text-[#8A8A98]">Cargando ficha…</p>}>
        <PerfilBoard />
      </Suspense>
    </AppShell>
  );
}
