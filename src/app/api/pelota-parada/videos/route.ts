import { NextResponse } from "next/server";
import { buildQuery, type SpFase, type SpKind, type SpTipo } from "@/lib/sp/catalog";
import { searchVideos, youtubeLive } from "@/lib/sp/youtube";
import { fail, NO_STORE, spGuard, str } from "@/lib/sp/http";

export const dynamic = "force-dynamic";
const TIPOS = ["todos", "lateral", "penal", "tiro_libre", "abp"];
const FASES = ["todas", "ataque", "defensa"];
const KINDS = ["jugador_propio", "jugador_rival", "rival_unico", "rival_constante", "equipo"];

/** GET ?subject=Arsenal&tipo=abp&fase=ataque&months=12&order=relevance&kind=equipo&page=<token> */
export async function GET(req: Request) {
  const blocked = spGuard();
  if (blocked) return blocked;
  const sp = new URL(req.url).searchParams;
  const subject = str(sp.get("subject"), 80);
  if (subject.length < 2) return NextResponse.json({ error: "Falta el equipo o jugador a buscar." }, { status: 400 });
  const tipo = (TIPOS.includes(sp.get("tipo") ?? "") ? sp.get("tipo") : "todos") as SpTipo | "todos";
  const fase = (FASES.includes(sp.get("fase") ?? "") ? sp.get("fase") : "todas") as SpFase | "todas";
  const kind = (KINDS.includes(sp.get("kind") ?? "") ? sp.get("kind") : "equipo") as SpKind | "equipo";
  const months = Math.min(36, Math.max(1, Number(sp.get("months")) || 12));
  const order = sp.get("order") === "date" ? "date" : "relevance";
  const page = str(sp.get("page"), 100) || undefined;
  const q = buildQuery(subject, tipo, fase, kind);
  try {
    const r = await searchVideos(q, months, order, page);
    return NextResponse.json({ ...r, query: q, live: youtubeLive() }, { headers: NO_STORE });
  } catch (e) {
    return fail("videos", e, "No se pudo buscar en YouTube.");
  }
}
