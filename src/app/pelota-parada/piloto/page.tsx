import { AppShell } from "@/components/AppShell";
import { SpPilotBoard } from "@/components/sp/SpPilotBoard";
import { listPilotData } from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { matches, events, backend } = await listPilotData();
  return (
    <AppShell
      crumb="Pelota parada"
      crumbCurrent="Piloto de video"
      path="/pelota-parada/piloto"
      pill="Piloto privado · muestra visual"
    >
      <SpPilotBoard initialMatches={matches} initialEvents={events} backend={backend} />
    </AppShell>
  );
}
