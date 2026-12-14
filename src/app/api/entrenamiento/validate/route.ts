import { NextResponse } from "next/server";
import { NO_STORE, trainingGuard } from "@/lib/training/guard";
import { isFinalKeeper } from "@/lib/training/logic";
import { insertValidations, listKeeperActions } from "@/lib/training/store";
import type { NewValidationInput } from "@/lib/training/types";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  let body: { validated_by?: unknown; items?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const by = typeof body.validated_by === "string" ? body.validated_by.trim().slice(0, 60) : "";
  if (!by) return NextResponse.json({ error: "Falta el nombre de quien valida." }, { status: 400 });
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 60) {
    return NextResponse.json({ error: "Lista de decisiones inválida." }, { status: 400 });
  }
  try {
    const observations = await listKeeperActions();
    const ids = new Set(observations.map((o) => o.id));
    const items: NewValidationInput[] = [];
    for (const raw of body.items as Record<string, unknown>[]) {
      const id = typeof raw?.observation_id === "string" ? raw.observation_id : "";
      if (!ids.has(id)) return NextResponse.json({ error: `Observación desconocida: ${id}` }, { status: 400 });
      if (!isFinalKeeper(raw.final_keeper)) return NextResponse.json({ error: "Arquero inválido." }, { status: 400 });
      const method = raw.method === "tanda" ? "tanda" : "individual";
      const accion = typeof raw.accion_corregida === "string" ? raw.accion_corregida.trim().slice(0, 140) : null;
      const ms = typeof raw.decision_ms === "number" && Number.isFinite(raw.decision_ms) ? Math.min(raw.decision_ms, 3_600_000) : null;
      const batch = typeof raw.batch_id === "string" && UUID.test(raw.batch_id) ? raw.batch_id : null;
      const test = typeof raw.test_run_id === "string" && UUID.test(raw.test_run_id) ? raw.test_run_id : null;
      items.push({ observation_id: id, final_keeper: raw.final_keeper, accion_corregida: accion || null, decision_ms: ms, method, batch_id: batch, test_run_id: test });
    }
    const created = await insertValidations(items, by, observations);
    return NextResponse.json({ created }, { headers: NO_STORE });
  } catch (e) {
    console.error("entrenamiento/validate", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo guardar la decisión." }, { status: 502, headers: NO_STORE });
  }
}
