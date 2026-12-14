import { AppShell } from "@/components/AppShell";
import { RivalesBoard } from "@/components/RivalesBoard";

export default function RivalesPage() {
  return (
    <AppShell crumb="Análisis del rival (muestra)" crumbCurrent="Pre-partido rival y ABP" path="/rivales" variant="rail">
      <RivalesBoard />
    </AppShell>
  );
}
