import { AppShell } from "@/components/AppShell";
import { ComparadorBoard } from "@/components/ComparadorBoard";

export default function ComparadorPage() {
  return (
    <AppShell crumb="Comparador" crumbCurrent="Puesto: Arquero" path="/comparador" variant="rail">
      <ComparadorBoard />
    </AppShell>
  );
}
