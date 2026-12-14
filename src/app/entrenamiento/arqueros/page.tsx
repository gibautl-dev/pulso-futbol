import { AppShell } from "@/components/AppShell";
import { KeeperLibrary } from "@/components/training/KeeperLibrary";
import { TRAINING_PENDING_MESSAGE, trainingConfigMissing } from "@/lib/training/config";

export const dynamic = "force-dynamic";

export default async function VideotecaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const a = typeof sp.arquero === "string" ? sp.arquero : "";
  const initialKeeper = (["A", "B", "C", "D"] as string[]).includes(a) ? (a as "A" | "B" | "C" | "D") : "todos";
  const initialClip = typeof sp.clip === "string" ? sp.clip : null;
  const blocked = trainingConfigMissing().length > 0;
  return (
    <AppShell crumb="Entrenamiento" crumbCurrent="Videoteca por arquero" path="/entrenamiento/arqueros" pill="Confidencial · entrenamiento de arqueros">
      {blocked ? <div className="card p-5 text-[13px] text-[#ffc46b]">{TRAINING_PENDING_MESSAGE}</div> : <KeeperLibrary initialKeeper={initialKeeper} initialClip={initialClip} />}
    </AppShell>
  );
}
