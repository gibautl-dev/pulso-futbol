import { NextResponse } from "next/server";
import { NO_STORE, trainingGuard } from "@/lib/training/guard";
import { createShare, filterOptions, FILTER_TYPES, listActiveShares, PUBLIC_BASE_URL, revokeShare, type FilterType } from "@/lib/training/share";
import { isFinalKeeper } from "@/lib/training/logic";
import type { KeeperLetter } from "@/lib/training/types";

// Gestión de links públicos. Está detrás de la contraseña de la demo (proxy) y del guard de entrenamiento.
export const dynamic = "force-dynamic";

function letter(v: unknown): KeeperLetter | null {
  return isFinalKeeper(v) && v !== "descartada" ? (v as KeeperLetter) : null;
}

/** Base de los links: la de producción; en localhost, el origen local (solo para pruebas). */
function baseUrl(req: Request): string {
  const u = new URL(req.url);
  return /^(localhost|127\.0\.0\.1)$/.test(u.hostname) ? u.origin : PUBLIC_BASE_URL;
}

export async function GET(req: Request) {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  const k = letter(new URL(req.url).searchParams.get("keeper"));
  if (!k) return NextResponse.json({ error: "Arquero inválido." }, { status: 400 });
  try {
    // ?options=1 también devuelve los valores reales de filtro de este arquero, con su conteo de clips
    const withOptions = new URL(req.url).searchParams.get("options") === "1";
    const [shares, options] = await Promise.all([listActiveShares(k), withOptions ? filterOptions(k) : Promise.resolve(undefined)]);
    return NextResponse.json({ shares, base: baseUrl(req), ...(options ? { options } : {}) }, { headers: NO_STORE });
  } catch (e) {
    console.error("entrenamiento/share GET", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudieron cargar los links." }, { status: 502, headers: NO_STORE });
  }
}

/** Crea un link. El token en claro solo vuelve en esta respuesta; en la base queda su hash. */
export async function POST(req: Request) {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  let body: { keeper?: unknown; created_by?: unknown; filter_type?: unknown; filter_value?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const k = letter(body.keeper);
  const by = typeof body.created_by === "string" ? body.created_by.trim().slice(0, 60) : "";
  if (!k) return NextResponse.json({ error: "Arquero inválido." }, { status: 400 });
  if (!by) return NextResponse.json({ error: "Poné tu nombre para dejar registro de quién crea el link." }, { status: 400 });
  const ft = (body.filter_type ?? "todos") as FilterType;
  if (!FILTER_TYPES.includes(ft)) return NextResponse.json({ error: "Filtro inválido." }, { status: 400 });
  const fv = typeof body.filter_value === "string" ? body.filter_value.trim().slice(0, 200) : "";
  if (ft !== "todos" && !fv) return NextResponse.json({ error: "Elegí el valor del filtro." }, { status: 400 });
  try {
    const r = await createShare(k, by, { type: ft, value: ft === "todos" ? null : fv });
    if ("error" in r) return NextResponse.json({ error: r.error }, { status: 409, headers: NO_STORE });
    return NextResponse.json({ share: r.share, url: baseUrl(req) + "/arquero/" + r.token }, { status: 201, headers: NO_STORE });
  } catch (e) {
    console.error("entrenamiento/share POST", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo crear el link." }, { status: 502, headers: NO_STORE });
  }
}

export async function DELETE(req: Request) {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Link inválido." }, { status: 400 });
  try {
    const ok = await revokeShare(id);
    return NextResponse.json({ revoked: ok }, { headers: NO_STORE });
  } catch (e) {
    console.error("entrenamiento/share DELETE", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo revocar el link." }, { status: 502, headers: NO_STORE });
  }
}
