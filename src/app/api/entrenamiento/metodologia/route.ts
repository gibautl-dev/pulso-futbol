import { NextResponse } from "next/server";
import { NO_STORE, trainingGuard } from "@/lib/training/guard";
import { APRENDIZAJE, BLOQUES, RESTRICCIONES, TECNICAS, bloqueLabel, tecnicaPermitida } from "@/lib/training/metodologia";
import { insertAnnotation, listKeeperActions } from "@/lib/training/store";
import type { NewAnnotationInput } from "@/lib/training/types";

export const dynamic = "force-dynamic";

function txt(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t || null;
}

/** Guarda la metodología que carga el cuerpo técnico para una acción (solo agrega filas; vale la última). */
export async function POST(req: Request) {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const by = txt(b.annotated_by, 60);
  if (!by) return NextResponse.json({ error: "Falta el nombre de quien carga." }, { status: 400 });
  const id = txt(b.observation_id, 40) ?? "";
  const bloque = txt(b.bloque, 20);
  if (bloque && !BLOQUES.some((x) => x.id === bloque)) return NextResponse.json({ error: "Bloque inválido." }, { status: 400 });
  const tecnica = txt(b.tecnica, 40);
  if (tecnica && !TECNICAS.some((x) => x.id === tecnica)) return NextResponse.json({ error: "Técnica inválida." }, { status: 400 });
  if (tecnica && !tecnicaPermitida(tecnica, bloque)) {
    const t = TECNICAS.find((x) => x.id === tecnica)!;
    return NextResponse.json({ error: "«" + t.label + "» es un trabajo del bloque " + (t.bloques ?? []).map(bloqueLabel).join(" / ") + ": elegí ese bloque." }, { status: 400 });
  }
  const ap = txt(b.hubo_aprendizaje, 20);
  if (ap && !APRENDIZAJE.some((x) => x.id === ap)) return NextResponse.json({ error: "Valor de ¿hubo aprendizaje? inválido." }, { status: 400 });
  const restricciones = Array.isArray(b.restricciones) ? (b.restricciones as unknown[]).filter((r): r is string => typeof r === "string" && RESTRICCIONES.includes(r)) : [];
  try {
    const obs = await listKeeperActions();
    if (!obs.some((o) => o.id === id)) return NextResponse.json({ error: "Acción desconocida: " + id }, { status: 400 });
    const row: NewAnnotationInput = {
      observation_id: id,
      bloque,
      tecnica,
      tecnica_variante: txt(b.tecnica_variante, 60),
      restricciones,
      hubo_aprendizaje: ap as NewAnnotationInput["hubo_aprendizaje"],
      error_detectado: txt(b.error_detectado, 500),
      correccion: txt(b.correccion, 500),
      planificacion: txt(b.planificacion, 500),
      annotated_by: by,
    };
    const created = await insertAnnotation(row);
    return NextResponse.json({ created }, { headers: NO_STORE });
  } catch (e) {
    console.error("entrenamiento/metodologia", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo guardar." }, { status: 502, headers: NO_STORE });
  }
}
