import { AppShell } from "@/components/AppShell";
import { SpIdeasBoard } from "@/components/sp/SpIdeasBoard";
import { listPilotDataSafe } from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, { events }] = await Promise.all([searchParams, listPilotDataSafe()]);
  const e = typeof sp.e === "string" ? sp.e.slice(0, 80) : undefined;
  const clubEvents = events.filter((ev) => ev.ambito === "club");
  return (
    <AppShell crumb="Pelota parada" crumbCurrent="Ideas" path="/pelota-parada/ideas" pill="Pelota parada · ataque y defensa">
      <SpIdeasBoard initialTeam={e} verifiedClubEvents={clubEvents} />
    </AppShell>
  );
}
