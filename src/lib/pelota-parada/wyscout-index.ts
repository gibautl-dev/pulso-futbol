// Acceso server-side al índice de referencias observadas en Wyscout (sp_wyscout_index)
// y a los recursos externos verificados por partido (sp_wyscout_match_resources).
// Nunca exponer la service key ni volcar datos privados en logs.

export type WyscoutMatchPeriod = "1T" | "2T";

export interface WyscoutExternalLink {
  label: string;
  url: string;
}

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
  /** Período contrastado con fuente externa verificada (solo si existe). */
  periodo_contrastado?: WyscoutMatchPeriod | null;
  desenlace_contrastado?: string | null;
  clave_revision?: string | null;
  fecha_local?: string | null;
  enlaces_externos?: WyscoutExternalLink[];
  fuentes_verificacion?: WyscoutExternalLink[];
  /** Ejecutante según fuente complementaria (no pisa el ejecutante observado en Wyscout). */
  ejecutante_complementario?: string | null;
  ejecutante_complementario_fuente?: string | null;
  /** Metadata verificada del partido (p. ej. marcador oficial distinto al del proveedor). */
  partido_metadata?: WyscoutMatchMetadata | null;
}

export interface WyscoutMatchMetadata {
  partido: string;
  seleccion: string | null;
  titulo_oficial: string | null;
  marcador_oficial: string | null;
  marcador_proveedor: string | null;
  nota_discrepancia: string | null;
  fuente_url: string | null;
  fuente_label: string | null;
}

export interface WyscoutMatchResource {
  id: string;
  partido: string;
  seleccion: string | null;
  tipo: string;
  label: string;
  url: string;
  fuente: string | null;
  nota: string | null;
}

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

function sbHeaders(key: string): Record<string, string> {
  return {
    apikey: key,
    ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
  };
}

/** Solo enlaces https con etiqueta; descarta cualquier otra cosa. */
export function normalizeExternalLinks(raw: unknown): WyscoutExternalLink[] {
  if (!Array.isArray(raw)) return [];
  const out: WyscoutExternalLink[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const label = (entry as { label?: unknown }).label;
    const url = (entry as { url?: unknown }).url;
    if (typeof label !== "string" || typeof url !== "string") continue;
    if (!/^https:\/\//i.test(url.trim())) continue;
    out.push({ label: label.trim(), url: url.trim() });
  }
  return out;
}

function normalizePeriod(raw: unknown): WyscoutMatchPeriod | null {
  return raw === "1T" || raw === "2T" ? raw : null;
}

function normalizeText(raw: unknown): string | null {
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

const BASE_COLS =
  "ref_key,seleccion_referencia,fecha_proveedor,partido_marcador,rival,resultado,tiempo_mmss,tipo,fase,ejecutante,fuente";
const VERIFIED_COLS =
  "periodo_contrastado,desenlace_contrastado,clave_revision,fecha_local,enlaces_externos,fuentes_verificacion,ejecutante_complementario,ejecutante_complementario_fuente";
const ORDER = "&order=seleccion_referencia.asc,fecha_proveedor.desc,tiempo_mmss.asc&limit=1000";

type RawItem = Record<string, unknown>;

function toItem(raw: RawItem): WyscoutIndexItem {
  return {
    ref_key: String(raw.ref_key ?? ""),
    seleccion_referencia: String(raw.seleccion_referencia ?? ""),
    fecha_proveedor: String(raw.fecha_proveedor ?? ""),
    partido_marcador: String(raw.partido_marcador ?? ""),
    rival: String(raw.rival ?? ""),
    resultado: String(raw.resultado ?? ""),
    tiempo_mmss: String(raw.tiempo_mmss ?? ""),
    tipo: String(raw.tipo ?? ""),
    fase: raw.fase === "En contra" ? "En contra" : "A favor",
    ejecutante: typeof raw.ejecutante === "string" ? raw.ejecutante : "",
    fuente: typeof raw.fuente === "string" ? raw.fuente : "",
    periodo_contrastado: normalizePeriod(raw.periodo_contrastado),
    desenlace_contrastado: normalizeText(raw.desenlace_contrastado),
    clave_revision: normalizeText(raw.clave_revision),
    fecha_local: normalizeText(raw.fecha_local),
    enlaces_externos: normalizeExternalLinks(raw.enlaces_externos),
    fuentes_verificacion: normalizeExternalLinks(raw.fuentes_verificacion),
    ejecutante_complementario: normalizeText(raw.ejecutante_complementario),
    ejecutante_complementario_fuente: normalizeText(raw.ejecutante_complementario_fuente),
    partido_metadata: null,
  };
}

export async function listWyscoutIndexSafe(): Promise<WyscoutIndexItem[]> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  if (!url || !key) return [];
  try {
    let res = await fetch(`${url}/rest/v1/sp_wyscout_index?select=${BASE_COLS},${VERIFIED_COLS}${ORDER}`, {
      headers: sbHeaders(key),
      cache: "no-store",
    });
    // Compatibilidad si las columnas aditivas todavía no existieran.
    if (!res.ok) {
      res = await fetch(`${url}/rest/v1/sp_wyscout_index?select=${BASE_COLS}${ORDER}`, {
        headers: sbHeaders(key),
        cache: "no-store",
      });
    }
    if (!res.ok) return [];
    const rows = (await res.json()) as RawItem[];
    const items = Array.isArray(rows) ? rows.map(toItem) : [];
    const metadata = await listWyscoutMatchMetadataSafe();
    if (metadata.length > 0) {
      const byPartido = new Map(metadata.map((m) => [m.partido, m]));
      for (const it of items) it.partido_metadata = byPartido.get(it.partido_marcador) ?? null;
    }
    return items;
  } catch {
    return [];
  }
}

export async function listWyscoutMatchResourcesSafe(): Promise<WyscoutMatchResource[]> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  if (!url || !key) return [];
  try {
    const res = await fetch(
      `${url}/rest/v1/sp_wyscout_match_resources?select=id,partido,seleccion,tipo,label,url,fuente,nota&order=partido.asc,created_at.asc&limit=500`,
      { headers: sbHeaders(key), cache: "no-store" },
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as RawItem[];
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r) => typeof r.url === "string" && /^https:\/\//i.test(r.url) && typeof r.label === "string")
      .map((r) => ({
        id: String(r.id ?? ""),
        partido: String(r.partido ?? ""),
        seleccion: normalizeText(r.seleccion),
        tipo: typeof r.tipo === "string" ? r.tipo : "resumen",
        label: String(r.label ?? ""),
        url: String(r.url ?? ""),
        fuente: normalizeText(r.fuente),
        nota: normalizeText(r.nota),
      }));
  } catch {
    return [];
  }
}

export async function listWyscoutMatchMetadataSafe(): Promise<WyscoutMatchMetadata[]> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  if (!url || !key) return [];
  try {
    const res = await fetch(
      `${url}/rest/v1/sp_wyscout_match_metadata?select=partido,seleccion,titulo_oficial,marcador_oficial,marcador_proveedor,nota_discrepancia,fuente_url,fuente_label&order=partido.asc&limit=500`,
      { headers: sbHeaders(key), cache: "no-store" },
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as RawItem[];
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r) => typeof r.partido === "string" && r.partido)
      .map((r) => {
        const fuente = normalizeText(r.fuente_url);
        return {
          partido: String(r.partido),
          seleccion: normalizeText(r.seleccion),
          titulo_oficial: normalizeText(r.titulo_oficial),
          marcador_oficial: normalizeText(r.marcador_oficial),
          marcador_proveedor: normalizeText(r.marcador_proveedor),
          nota_discrepancia: normalizeText(r.nota_discrepancia),
          fuente_url: fuente && /^https:\/\//i.test(fuente) ? fuente : null,
          fuente_label: normalizeText(r.fuente_label),
        };
      });
  } catch {
    return [];
  }
}
