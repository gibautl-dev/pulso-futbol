import { AppShell } from "@/components/AppShell";
import { ReviewBoard } from "@/components/training/ReviewBoard";
import { TRAINING_PENDING_MESSAGE, trainingConfigMissing } from "@/lib/training/config";

export const dynamic = "force-dynamic";

export default async function RevisionPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const initialObs = typeof sp.obs === "string" && sp.obs ? sp.obs.slice(0, 40) : null;
  const blocked = trainingConfigMissing().length > 0;
  return (
    <AppShell crumb="Entrenamiento" crumbCurrent="Revisión de acciones" path="/entrenamiento/revision" pill="Confidencial · entrenamiento de arqueros">
      {blocked ? <div className="card p-5 text-[13px] text-[#ffc46b]">{TRAINING_PENDING_MESSAGE}</div> : <ReviewBoard initialObs={initialObs} />}
    </AppShell>
  );
}
