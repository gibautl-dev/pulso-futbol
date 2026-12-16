import { NextResponse } from "next/server";
import { TIPOS, type SpFase, type SpTipo } from "@/lib/sp/catalog";
import { createIdea, deleteIdea, listIdeas } from "@/lib/sp/store";
import { fail, NO_STORE, spGuard, str } from "@/lib/sp/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const blocked = spGuard();
  if (blocked) return blocked;
  try {
    return NextResponse.json({ ideas: await listIdeas() }, { headers: NO_STORE });
  } catch (e) {
    return fail("ideas GET", e, "No se pudieron cargar las ideas.");
  }
}

export async function POST(req: Request) {
  const blocked = spGuard();
  if (blocked) return blocked;
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const youtube_id = str(b.youtube_id, 11);
  if (!/^[A-Za-z0-9_-]{11}$/.test(youtube_id)) return NextResponse.json({ error: "Video inválido." }, { status: 400 });
  const tipo = str(b.tipo) as SpTipo;
  if (!TIPOS.some((t) => t.id === tipo)) return NextResponse.json({ error: "Elegí el tipo (Lateral, Penal, Tiro libre o ABP)." }, { status: 400 });
  const fase = str(b.fase) as SpFase;
  if (fase !== "ataque" && fase !== "defensa") return NextResponse.json({ error: "Elegí la fase (ataque o defensa)." }, { status: 400 });
  const subtipo = str(b.subtipo, 60) || null;
  if (tipo === "abp" && !subtipo) return NextResponse.json({ error: "En ABP elegí el subtipo (córner, saque de arco, etc.)." }, { status: 400 });
  const start = Math.min(36000, Math.max(0, Math.round(Number(b.start_s) || 0)));
  const entity = Number(b.entity_id);
  try {
    const idea = await createIdea({
      youtube_id,
      title: str(b.title, 300) || "(sin título)",
      channel: str(b.channel, 120) || null,
      published_at: str(b.published_at, 40) || null,
      tipo,
      subtipo,
      fase,
      equipo: str(b.equipo, 80) || null,
      liga: str(b.liga, 60) || null,
      jugador: str(b.jugador, 80) || null,
      notas: str(b.notas, 1000) || null,
      start_s: start,
      entity_id: Number.isInteger(entity) && entity > 0 ? entity : null,
      created_by: str(b.created_by, 60) || "CT",
    });
    return NextResponse.json({ idea }, { status: 201, headers: NO_STORE });
  } catch (e) {
    return fail("ideas POST", e, "No se pudo guardar la idea.");
  }
}

/** Borra una idea guardada del repositorio (solo filas de sp_ideas). */
export async function DELETE(req: Request) {
  const blocked = spGuard();
  if (blocked) return blocked;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Idea inválida." }, { status: 400 });
  try {
    return NextResponse.json({ deleted: await deleteIdea(id) }, { headers: NO_STORE });
  } catch (e) {
    return fail("ideas DELETE", e, "No se pudo borrar la idea.");
  }
}
