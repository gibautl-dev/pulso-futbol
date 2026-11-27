import { AppShell } from "@/components/AppShell";
import { PlantelBoard } from "@/components/PlantelBoard";

export default function PlantelPage() {
  return (
    <AppShell crumb="Plantel" crumbCurrent="Seguimiento" path="/plantel" variant="side">
      <PlantelBoard />
    </AppShell>
  );
}
