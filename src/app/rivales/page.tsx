import { AppShell } from "@/components/AppShell";
import { RivalesBoard } from "@/components/RivalesBoard";

export default function RivalesPage() {
  return (
    <AppShell crumb="Rivales (muestra)" crumbCurrent="Scouting y pelota parada" path="/rivales" variant="rail">
      <RivalesBoard />
    </AppShell>
  );
}
