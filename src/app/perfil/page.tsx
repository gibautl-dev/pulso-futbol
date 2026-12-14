import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { PerfilBoard } from "@/components/PerfilBoard";

export default function PerfilPage() {
  return (
    <AppShell crumb="Perfil del arquero" crumbCurrent="Pilares y atributos" path="/perfil" variant="rail">
      <Suspense fallback={<p className="text-sm text-[#8A8A98]">Cargando ficha…</p>}>
        <PerfilBoard />
      </Suspense>
    </AppShell>
  );
}
