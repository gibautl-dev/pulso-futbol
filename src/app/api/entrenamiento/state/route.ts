import { NextResponse } from "next/server";
import { NO_STORE, trainingGuard } from "@/lib/training/guard";
import { loadTrainingState } from "@/lib/training/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  try {
    const state = await loadTrainingState();
    return NextResponse.json(state, { headers: NO_STORE });
  } catch (e) {
    console.error("entrenamiento/state", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudieron cargar los datos de entrenamiento." }, { status: 502, headers: NO_STORE });
  }
}
