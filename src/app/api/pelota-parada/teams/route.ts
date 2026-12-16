import { NextResponse } from "next/server";
import { LEAGUES } from "@/lib/sp/catalog";
import { deactivateWatchTeam, listWatchTeams, upsertWatchTeam } from "@/lib/sp/store";
import { fail, NO_STORE, spGuard, str } from "@/lib/sp/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const blocked = spGuard();
  if (blocked) return blocked;
  try {
    return NextResponse.json({ teams: await listWatchTeams() }, { headers: NO_STORE });
  } catch (e) {
    return fail("teams GET", e, "No se pudieron cargar los equipos elegidos.");
  }
}

/** Agrega un equipo a la selección de ideas. origin=sugerencia_ia cuando viene de "Sugerir equipos (IA)". */
export async function POST(req: Request) {
  const blocked = spGuard();
  if (blocked) return blocked;
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const league = str(b.league, 40);
  const team = str(b.team, 80);
  if (!LEAGUES.some((l) => l.id === league) && league !== "otra") return NextResponse.json({ error: "Liga inválida." }, { status: 400 });
  if (team.length < 2) return NextResponse.json({ error: "Poné el equipo." }, { status: 400 });
  try {
    const t = await upsertWatchTeam(league, team, b.origin === "sugerencia_ia" ? "sugerencia_ia" : "manual");
    return NextResponse.json({ team: t }, { status: 201, headers: NO_STORE });
  } catch (e) {
    return fail("teams POST", e, "No se pudo agregar el equipo.");
  }
}

export async function DELETE(req: Request) {
  const blocked = spGuard();
  if (blocked) return blocked;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Equipo inválido." }, { status: 400 });
  try {
    await deactivateWatchTeam(id);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (e) {
    return fail("teams DELETE", e, "No se pudo sacar el equipo.");
  }
}

