// Acceso server-side al índice de referencias observadas en Wyscout (sp_wyscout_index),
// a los recursos externos verificados por partido (sp_wyscout_match_resources) y al estado
// privado del descubrimiento automático de videos públicos.
// Nunca exponer la service key ni volcar datos privados en logs.

export type WyscoutMatchPeriod = "1T" | "2T";

export type WyscoutDiscoveryStatus = "verificado" | "candidato" | "resumen" | "sin_coincidencia";

export type WyscoutCandidateClassification =
  | "verificado"
  | "candidato"
  | "resumen"
  | "sin_coincidencia"
  | "descartado";

export interface WyscoutExternalLink {
  label: string;
  url: string;
}

export interface WyscoutIndexItem {
  id?: string;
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
  /** Estado de descubrimiento automático de videos públicos. */
  discovery_status?: WyscoutDiscoveryStatus | null;
  discovery_last_checked_at?: string | null;
  discovery_note?: string | null;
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

export interface WyscoutVideoCandidate {
  id: string;
  event_id: string;
  url: string;
  canonical_url: string;
  source: string;
  source_channel: string | null;
  title: string | null;
  classification: WyscoutCandidateClassification;
  timestamp_seconds: number | null;
  evidence: string;
  confidence: "high" | "medium" | "low";
  confirmed_by_user: boolean;
  rejected_by_user: boolean;
  last_checked_at: string;
}

export interface WyscoutDiscoveryError {
  source: string;
  code: string;
  message: string;
  match?: string;
}

export interface WyscoutDiscoveryRun {
  id: string;
  started_at: string;
  finished_at: string | null;
  trigger_source: "manual" | "scheduled" | "initial";
  status: "running" | "completed" | "completed_with_errors" | "failed";
  total_scope: number;
  already_verified_count: number;
  verificado_count: number;
  candidato_count: number;
  resumen_count: number;
  sin_coincidencia_count: number;
  descartado_count: number;
  auto_linked_count: number;
  new_candidates_count: number;
  errors: WyscoutDiscoveryError[];
  summary: Record<string, unknown>;
}

export interface WyscoutDiscoverySummary {
  totalReferences: number;
  alreadyVerifiedCount: number;
  pendingScopeCount: number;
  counts: {
    verificado: number;
    candidato: number;
    resumen: number;
    sin_coincidencia: number;
    descartado: number;
  };
  youtubeApiConfigured: boolean;
  lastRun: WyscoutDiscoveryRun | null;
  nextScheduledRun: string | null;
  scheduleLabel: string;
  errors: WyscoutDiscoveryError[];
}

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

export function sbHeaders(key: string): Record<string, string> {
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

function normalizeDiscoveryStatus(raw: unknown): WyscoutDiscoveryStatus | null {
  return raw === "verificado" || raw === "candidato" || raw === "resumen" || raw === "sin_coincidencia" ? raw : null;
}

function normalizeText(raw: unknown): string | null {
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

const BASE_COLS =
  "id,ref_key,seleccion_referencia,fecha_proveedor,partido_marcador,rival,resultado,tiempo_mmss,tipo,fase,ejecutante,fuente";
const VERIFIED_COLS =
  "periodo_contrastado,desenlace_contrastado,clave_revision,fecha_local,enlaces_externos,fuentes_verificacion,ejecutante_complementario,ejecutante_complementario_fuente";
const DISCOVERY_COLS = "discovery_status,discovery_last_checked_at,discovery_note";
const ORDER = "&order=seleccion_referencia.asc,fecha_proveedor.desc,tiempo_mmss.asc&limit=1000";

type RawItem = Record<string, unknown>;

function toItem(raw: RawItem): WyscoutIndexItem {
  return {
    id: typeof raw.id === "string" ? raw.id : undefined,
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
    discovery_status: normalizeDiscoveryStatus(raw.discovery_status),
    discovery_last_checked_at: normalizeText(raw.discovery_last_checked_at),
    discovery_note: normalizeText(raw.discovery_note),
  };
}

export async function listWyscoutIndexSafe(): Promise<WyscoutIndexItem[]> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  if (!url || !key) return [];
  try {
    let res = await fetch(url + "/rest/v1/sp_wyscout_index?select=" + BASE_COLS + "," + VERIFIED_COLS + "," + DISCOVERY_COLS + ORDER, {
      headers: sbHeaders(key),
      cache: "no-store",
    });
    if (!res.ok) {
      res = await fetch(url + "/rest/v1/sp_wyscout_index?select=" + BASE_COLS + "," + VERIFIED_COLS + ORDER, {
        headers: sbHeaders(key),
        cache: "no-store",
      });
    }
    if (!res.ok) {
      res = await fetch(url + "/rest/v1/sp_wyscout_index?select=" + BASE_COLS + ORDER, {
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
      url + "/rest/v1/sp_wyscout_match_resources?select=id,partido,seleccion,tipo,label,url,fuente,nota&order=partido.asc,created_at.asc&limit=500",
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
      url + "/rest/v1/sp_wyscout_match_metadata?select=partido,seleccion,titulo_oficial,marcador_oficial,marcador_proveedor,nota_discrepancia,fuente_url,fuente_label&order=partido.asc&limit=500",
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

/**
 * Calcula el próximo lunes a las 09:00 America/Buenos_Aires (UTC-3 = 12:00 UTC)
 * mientras queden referencias pendientes sin enlace puntual verificado.
 */
export function computeNextWeeklyRunIso(pendingCount: number, now: Date = new Date()): string | null {
  if (pendingCount <= 0) return null;
  const ART_OFFSET_MS = -3 * 3600 * 1000;
  const artNow = new Date(now.getTime() + ART_OFFSET_MS);
  const dow = artNow.getUTCDay();
  const hour = artNow.getUTCHours();
  const min = artNow.getUTCMinutes();
  const sec = artNow.getUTCSeconds();

  let daysUntilMonday = (1 - dow + 7) % 7;
  if (daysUntilMonday === 0 && (hour > 9 || (hour === 9 && (min > 0 || sec > 0)))) {
    daysUntilMonday = 7;
  }

  const targetArt = new Date(
    Date.UTC(
      artNow.getUTCFullYear(),
      artNow.getUTCMonth(),
      artNow.getUTCDate() + daysUntilMonday,
      9,
      0,
      0,
      0,
    ),
  );
  return new Date(targetArt.getTime() - ART_OFFSET_MS).toISOString();
}

export async function listWyscoutVideoCandidatesSafe(): Promise<WyscoutVideoCandidate[]> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  if (!url || !key) return [];
  try {
    const res = await fetch(
      url + "/rest/v1/sp_wyscout_video_candidates?select=id,event_id,url,canonical_url,source,source_channel,title,classification,timestamp_seconds,evidence,confidence,confirmed_by_user,rejected_by_user,last_checked_at&order=created_at.asc&limit=5000",
      { headers: sbHeaders(key), cache: "no-store" },
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as RawItem[];
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r) => typeof r.id === "string" && typeof r.event_id === "string" && typeof r.url === "string")
      .map((r) => ({
        id: String(r.id),
        event_id: String(r.event_id),
        url: String(r.url),
        canonical_url: String(r.canonical_url ?? r.url),
        source: String(r.source ?? "web_public"),
        source_channel: normalizeText(r.source_channel),
        title: normalizeText(r.title),
        classification: (
          r.classification === "verificado" ||
          r.classification === "candidato" ||
          r.classification === "resumen" ||
          r.classification === "sin_coincidencia" ||
          r.classification === "descartado"
            ? r.classification
            : "candidato"
        ) as WyscoutCandidateClassification,
        timestamp_seconds:
          typeof r.timestamp_seconds === "number" && Number.isFinite(r.timestamp_seconds)
            ? Math.max(0, Math.floor(r.timestamp_seconds))
            : null,
        evidence: typeof r.evidence === "string" ? r.evidence : "",
        confidence: (r.confidence === "high" || r.confidence === "medium" ? r.confidence : "low") as
          | "high"
          | "medium"
          | "low",
        confirmed_by_user: Boolean(r.confirmed_by_user),
        rejected_by_user: Boolean(r.rejected_by_user),
        last_checked_at: typeof r.last_checked_at === "string" ? r.last_checked_at : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

export async function getLatestWyscoutDiscoveryRunSafe(): Promise<WyscoutDiscoveryRun | null> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  if (!url || !key) return null;
  try {
    const res = await fetch(
      url + "/rest/v1/sp_wyscout_video_discovery_runs?select=*&order=started_at.desc&limit=1",
      { headers: sbHeaders(key), cache: "no-store" },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as RawItem[];
    const r = Array.isArray(rows) ? rows[0] : null;
    if (!r || typeof r.id !== "string") return null;
    return {
      id: String(r.id),
      started_at: String(r.started_at ?? ""),
      finished_at: normalizeText(r.finished_at),
      trigger_source: (r.trigger_source === "scheduled" || r.trigger_source === "initial" ? r.trigger_source : "manual"),
      status: (
        r.status === "running" ||
        r.status === "completed" ||
        r.status === "completed_with_errors" ||
        r.status === "failed"
          ? r.status
          : "completed"
      ),
      total_scope: Number(r.total_scope ?? 0),
      already_verified_count: Number(r.already_verified_count ?? 0),
      verificado_count: Number(r.verificado_count ?? 0),
      candidato_count: Number(r.candidato_count ?? 0),
      resumen_count: Number(r.resumen_count ?? 0),
      sin_coincidencia_count: Number(r.sin_coincidencia_count ?? 0),
      descartado_count: Number(r.descartado_count ?? 0),
      auto_linked_count: Number(r.auto_linked_count ?? 0),
      new_candidates_count: Number(r.new_candidates_count ?? 0),
      errors: Array.isArray(r.errors) ? (r.errors as WyscoutDiscoveryError[]) : [],
      summary: r.summary && typeof r.summary === "object" && !Array.isArray(r.summary) ? (r.summary as Record<string, unknown>) : {},
    };
  } catch {
    return null;
  }
}

export async function getWyscoutDiscoverySnapshotSafe(items: WyscoutIndexItem[]): Promise<{
  discoverySummary: WyscoutDiscoverySummary;
  candidatesByEventId: Record<string, WyscoutVideoCandidate[]>;
}> {
  const [candidates, lastRun] = await Promise.all([
    listWyscoutVideoCandidatesSafe(),
    getLatestWyscoutDiscoveryRunSafe(),
  ]);

  const candidatesByEventId: Record<string, WyscoutVideoCandidate[]> = {};
  let discardedCandidates = 0;
  for (const c of candidates) {
    if (c.rejected_by_user || c.classification === "descartado") {
      discardedCandidates++;
      continue;
    }
    if (!candidatesByEventId[c.event_id]) candidatesByEventId[c.event_id] = [];
    candidatesByEventId[c.event_id].push(c);
  }

  let verifiedCount = 0;
  let candidatoCount = 0;
  let resumenCount = 0;
  let sinCoincidenciaCount = 0;

  for (const it of items) {
    const hasVerifiedLink = (it.enlaces_externos?.length ?? 0) > 0;
    const evCandidates = it.id ? candidatesByEventId[it.id] ?? [] : [];
    const hasConfirmed = evCandidates.some((c) => c.confirmed_by_user || c.classification === "verificado");

    if (hasVerifiedLink || hasConfirmed || it.discovery_status === "verificado") {
      verifiedCount++;
    } else if (evCandidates.some((c) => c.classification === "candidato") || it.discovery_status === "candidato") {
      candidatoCount++;
    } else if (evCandidates.some((c) => c.classification === "resumen") || it.discovery_status === "resumen") {
      resumenCount++;
    } else {
      sinCoincidenciaCount++;
    }
  }

  const pendingWithoutVerified = Math.max(0, items.length - verifiedCount);
  const nextScheduledRun = computeNextWeeklyRunIso(pendingWithoutVerified);

  const discoverySummary: WyscoutDiscoverySummary = {
    totalReferences: items.length,
    alreadyVerifiedCount: verifiedCount,
    pendingScopeCount: pendingWithoutVerified,
    counts: {
      verificado: verifiedCount,
      candidato: candidatoCount,
      resumen: resumenCount,
      sin_coincidencia: sinCoincidenciaCount,
      descartado: discardedCandidates,
    },
    youtubeApiConfigured: !!(process.env.YOUTUBE_API_KEY ?? "").trim(),
    lastRun,
    nextScheduledRun,
    scheduleLabel:
      pendingWithoutVerified > 0
        ? "Lunes 09:00 ART (mientras haya pendientes; bajo demanda disponible)"
        : "Sin pendientes · programación semanal en pausa",
    errors: lastRun?.errors ?? [],
  };

  return { discoverySummary, candidatesByEventId };
}
