import { AppShell } from "@/components/AppShell";
import { SpIdeasBoard } from "@/components/sp/SpIdeasBoard";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const e = typeof sp.e === "string" ? sp.e.slice(0, 80) : undefined;
  return (
    <AppShell crumb="Pelota parada" crumbCurrent="Ideas" path="/pelota-parada/ideas" pill="Pelota parada · ataque y defensa">
      <SpIdeasBoard initialTeam={e} />
    </AppShell>
  );
}
