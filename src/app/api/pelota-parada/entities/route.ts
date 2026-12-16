import { NextResponse } from "next/server";
import type { SpKind } from "@/lib/sp/catalog";
import { createEntity, listEntities, updateEntity } from "@/lib/sp/store";
import { fail, NO_STORE, spGuard, str } from "@/lib/sp/http";

export const dynamic = "force-dynamic";
const KINDS: SpKind[] = ["jugador_propio", "jugador_rival", "rival_unico", "rival_constante"];

export async function GET(req: Request) {
  const blocked = spGuard();
  if (blocked) return blocked;
  const kinds = (new URL(req.url).searchParams.get("kinds") ?? "").split(",").filter((k): k is SpKind => KINDS.includes(k as SpKind));
  try {
    return NextResponse.json({ entities: await listEntities(kinds) }, { headers: NO_STORE });
  } catch (e) {
    return fail("entities GET", e, "No se pudo cargar el seguimiento.");
  }
}

/** Activa un seguimiento (si ya existía con ese nombre, lo reactiva). */
export async function POST(req: Request) {
  const blocked = spGuard();
  if (blocked) return blocked;
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const kind = str(b.kind) as SpKind;
  if (!KINDS.includes(kind)) return NextResponse.json({ error: "Tipo de seguimiento inválido." }, { status: 400 });
  const name = str(b.name, 80);
  if (name.length < 2) return NextResponse.json({ error: "Poné el nombre." }, { status: 400 });
  const wm = Math.min(36, Math.max(1, Math.round(Number(b.window_months) || (kind === "rival_constante" ? 24 : kind === "rival_unico" ? 12 : 6))));
  try {
    const entity = await createEntity({
      kind,
      name,
      team: str(b.team, 80) || null,
      nation: str(b.nation, 60) || null,
      competition: str(b.competition, 80) || null,
      window_months: wm,
      notes: str(b.notes, 500) || null,
      created_by: str(b.created_by, 60) || "CT",
    });
    return NextResponse.json({ entity }, { status: 201, headers: NO_STORE });
  } catch (e) {
    return fail("entities POST", e, "No se pudo activar el seguimiento.");
  }
}

/** Pausar / reanudar o editar club y ventana. No se borra nada. */
export async function PATCH(req: Request) {
  const blocked = spGuard();
  if (blocked) return blocked;
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const id = Number(b.id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Seguimiento inválido." }, { status: 400 });
  const patch: { active?: boolean; team?: string | null; window_months?: number } = {};
  if (typeof b.active === "boolean") patch.active = b.active;
  if (typeof b.team === "string") patch.team = str(b.team, 80) || null;
  if (b.window_months !== undefined) patch.window_months = Math.min(36, Math.max(1, Math.round(Number(b.window_months) || 6)));
  try {
    return NextResponse.json({ entity: await updateEntity(id, patch) }, { headers: NO_STORE });
  } catch (e) {
    return fail("entities PATCH", e, "No se pudo actualizar el seguimiento.");
  }
}
