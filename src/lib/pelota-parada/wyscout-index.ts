// Acceso server-side al índice de referencias observadas en Wyscout (sp_wyscout_index).
// Nunca exponer la service key ni volcar datos privados en logs.

export interface WyscoutIndexItem {
  ref_key: string;
  seleccion_referencia: string;
  fecha_proveedor: string;
  partido_marcador: string;
  rival: string;
  resultado: string;
  tiempo_mmss: string;
  tipo: string;
  fase: "A favor" | "En contra";
  ejecutante: string;
  fuente: string;
}

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

export async function listWyscoutIndexSafe(): Promise<WyscoutIndexItem[]> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  if (!url || !key) return [];
  try {
    const res = await fetch(
      `${url}/rest/v1/sp_wyscout_index?select=ref_key,seleccion_referencia,fecha_proveedor,partido_marcador,rival,resultado,tiempo_mmss,tipo,fase,ejecutante,fuente&order=seleccion_referencia.asc,fecha_proveedor.desc,tiempo_mmss.asc&limit=1000`,
      {
        headers: {
          apikey: key,
          ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
        },
        cache: "no-store",
      },
    );
    if (!res.ok) return [];
    return (await res.json()) as WyscoutIndexItem[];
  } catch {
    return [];
  }
}
