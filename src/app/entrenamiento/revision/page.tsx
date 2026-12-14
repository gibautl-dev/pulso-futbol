import { AppShell } from "@/components/AppShell";
import { ReviewBoard } from "@/components/training/ReviewBoard";
import { TRAINING_PENDING_MESSAGE, trainingConfigMissing } from "@/lib/training/config";

export const dynamic = "force-dynamic";

export default function RevisionPage() {
  const blocked = trainingConfigMissing().length > 0;
  return (
    <AppShell crumb="Entrenamiento" crumbCurrent="Revisión de acciones" path="/entrenamiento/revision" pill="Confidencial · entrenamiento de arqueros">
      {blocked ? <div className="card p-5 text-[13px] text-[#ffc46b]">{TRAINING_PENDING_MESSAGE}</div> : <ReviewBoard />}
    </AppShell>
  );
}
