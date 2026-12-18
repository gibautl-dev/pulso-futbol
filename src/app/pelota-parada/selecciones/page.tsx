import { AppShell } from "@/components/AppShell";
import { SpTrackingBoard } from "@/components/sp/SpTrackingBoard";
import { listPilotDataSafe } from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, { events }] = await Promise.all([searchParams, listPilotDataSafe()]);
  const e = typeof sp.e === "string" ? sp.e.slice(0, 80) : undefined;
  return (
    <AppShell crumb="Pelota parada" crumbCurrent="Otras selecciones" path="/pelota-parada/selecciones" pill="Pelota parada · ataque y defensa">
      <SpTrackingBoard mode="selecciones" initial={e} pilotEvents={events} />
    </AppShell>
  );
}
