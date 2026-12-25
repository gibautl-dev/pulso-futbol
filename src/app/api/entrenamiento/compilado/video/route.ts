import { NextResponse } from "next/server";
import { NO_STORE, trainingGuard } from "@/lib/training/guard";
import { fetchCompiladoObject, findCompilado, loadCompiladosManifest } from "@/lib/training/compilados";

export const dynamic = "force-dynamic";

// Sirve el compilado (1 MP4 por arquero y día) desde el bucket privado, detrás del Basic Auth de la demo.
// ?descargar=1 fuerza la descarga como adjunto; sin ese parámetro se puede reproducir en el navegador.
export async function GET(req: Request) {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  const url = new URL(req.url);
  const arquero = url.searchParams.get("arquero") ?? "";
  const dia = url.searchParams.get("dia") ?? "";
  const descargar = url.searchParams.get("descargar") === "1";
  try {
    const m = await loadCompiladosManifest();
    const c = findCompilado(m, arquero, dia);
    if (!c) return NextResponse.json({ error: "No hay compilado para ese arquero y día." }, { status: 404, headers: NO_STORE });
    const upstream = await fetchCompiladoObject(c, req.headers.get("range"));
    if (!upstream.ok && upstream.status !== 206) {
      console.error("entrenamiento/compilado/video", upstream.status);
      return NextResponse.json({ error: "No se pudo leer el video compilado." }, { status: 502, headers: NO_STORE });
    }
    const h = new Headers();
    h.set("Content-Type", "video/mp4");
    h.set("Accept-Ranges", "bytes");
    h.set("Cache-Control", "private, no-store");
    h.set("X-Content-Type-Options", "nosniff");
    for (const k of ["content-length", "content-range"]) {
      const v = upstream.headers.get(k);
      if (v) h.set(k, v);
    }
    const fname = c.descarga.replace(/[^A-Za-z0-9._-]/g, "_");
    h.set("Content-Disposition", (descargar ? "attachment" : "inline") + '; filename="' + fname + '"');
    return new Response(upstream.body, { status: upstream.status, headers: h });
  } catch (e) {
    console.error("entrenamiento/compilado/video", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo leer el video compilado." }, { status: 502, headers: NO_STORE });
  }
}
