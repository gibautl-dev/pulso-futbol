import { NextResponse } from "next/server";
import { NO_STORE, trainingGuard } from "@/lib/training/guard";
import { loadCompiladosManifest } from "@/lib/training/compilados";

export const dynamic = "force-dynamic";

export async function GET() {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  try {
    const m = await loadCompiladosManifest();
    // No se exponen rutas internas del bucket: la descarga pasa por /api/entrenamiento/compilado/video.
    const compilados = m.compilados.map((c) => ({
      arquero: c.arquero,
      nombre: c.nombre,
      dia: c.dia,
      dia_label: c.dia_label,
      descarga: c.descarga,
      bytes: c.bytes,
      duracion_s: c.duracion_s,
      acciones_validadas: c.acciones_validadas,
      acciones_provisorias: c.acciones_provisorias,
      ejercicios: c.ejercicios.map((e) => ({
        n: e.n,
        nombre: e.nombre,
        bloque: e.bloque,
        restricciones: e.restricciones,
        tramos_originales: e.tramos_originales,
        inicio_s: e.inicio_s,
        inicio: e.inicio,
        acciones_validadas: e.acciones_validadas,
        acciones_provisorias: e.acciones_provisorias,
        cortes: e.cortes.map((k) => ({ camara: k.camara, desde_s: k.desde_s, hasta_s: k.hasta_s, en_compilado_s: k.en_compilado_s, duracion_s: k.duracion_s })),
      })),
    }));
    return NextResponse.json({ dias: m.dias, compilados, generado: m.generado }, { headers: NO_STORE });
  } catch (e) {
    console.error("entrenamiento/compilado", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudieron cargar los compilados del día." }, { status: 502, headers: NO_STORE });
  }
}
