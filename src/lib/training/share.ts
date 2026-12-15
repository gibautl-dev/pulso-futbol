// Links públicos por arquero. Solo del lado del servidor.
// Se guarda únicamente el sha256 del token; el token en claro se muestra una sola vez al crearlo.
import { createHash, randomBytes } from "node:crypto";
import { sb } from "./store";
import { cameraLabel, currentDecisions, fmtTime, byCameraTime } from "./logic";
import { bloqueLabel, currentAnnotations, metodologiaDe, tecnicaLabel } from "./metodologia";
import { listAnnotations, listKeepers, listObservations, listValidations, signPaths, SIGNED_URL_TTL_S } from "./store";
import type { KeeperLetter } from "./types";

export const SHARE_TTL_DAYS = 30;
export const MAX_ACTIVE_PER_KEEPER = 10;
export const PUBLIC_BASE_URL = "https://pulso-futbol.onrender.com";
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export interface ShareRow {
  id: number;
  keeper: KeeperLetter;
  token_hash: string;
  token_prefix: string | null;
  created_at: string;
  created_by: string;
  expires_at: string;
  revoked_at: string | null;
  last_viewed_at: string | null;
  view_count: number;
  filter_type: FilterType;
  filter_value: string | null;
}

export type FilterType = "todos" | "bloque" | "tecnica" | "accion";
export const FILTER_TYPES: FilterType[] = ["todos", "bloque", "tecnica", "accion"];

/** Lo que ve el cuerpo técnico en la lista (nunca incluye el hash). */
export interface ShareInfo {
  id: number;
  keeper: KeeperLetter;
  prefix: string | null;
  created_at: string;
  created_by: string;
  expires_at: string;
  last_viewed_at: string | null;
  view_count: number;
  filter_type: FilterType;
  filter_value: string | null;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
export function isTokenShape(t: string): boolean {
  return TOKEN_RE.test(t);
}
function info(r: ShareRow): ShareInfo {
  return {
    id: r.id,
    keeper: r.keeper,
    prefix: r.token_prefix,
    created_at: r.created_at,
    created_by: r.created_by,
    expires_at: r.expires_at,
    last_viewed_at: r.last_viewed_at,
    view_count: r.view_count,
    filter_type: r.filter_type ?? "todos",
    filter_value: r.filter_value ?? null,
  };
}

export async function listActiveShares(keeper: KeeperLetter): Promise<ShareInfo[]> {
  const now = encodeURIComponent(new Date().toISOString());
  const res = await sb(
    `/rest/v1/training_share_links?keeper=eq.${keeper}&revoked_at=is.null&expires_at=gt.${now}&select=*&order=created_at.desc`,
  );
  return ((await res.json()) as ShareRow[]).map(info);
}

export async function createShare(
  keeper: KeeperLetter,
  createdBy: string,
  filter: { type: FilterType; value: string | null } = { type: "todos", value: null },
): Promise<{ token: string; share: ShareInfo } | { error: string }> {
  if (filter.type !== "todos") {
    // el valor tiene que existir de verdad entre los clips vigentes de este arquero
    const opts = await filterOptions(keeper);
    const list = filter.type === "bloque" ? opts.bloques : filter.type === "tecnica" ? opts.tecnicas : opts.acciones;
    if (!list.some((o) => o.value === filter.value)) return { error: "Ese filtro no coincide con ningún clip de este arquero." };
  }
  const active = await listActiveShares(keeper);
  if (active.length >= MAX_ACTIVE_PER_KEEPER) return { error: "Ya hay " + MAX_ACTIVE_PER_KEEPER + " links activos para este arquero. Revocá alguno antes de crear otro." };
  const token = randomBytes(32).toString("base64url"); // 43 caracteres, 256 bits
  const expires = new Date(Date.now() + SHARE_TTL_DAYS * 86_400_000).toISOString();
  const res = await sb("/rest/v1/training_share_links?select=*", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify([{ keeper, token_hash: hashToken(token), token_prefix: token.slice(0, 5), created_by: createdBy, expires_at: expires, filter_type: filter.type, filter_value: filter.type === "todos" ? null : filter.value }]),
  });
  const row = ((await res.json()) as ShareRow[])[0];
  return { token, share: info(row) };
}

export async function revokeShare(id: number): Promise<boolean> {
  const res = await sb(`/rest/v1/training_share_links?id=eq.${id}&revoked_at=is.null&select=id`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ revoked_at: new Date().toISOString() }),
  });
  return ((await res.json()) as unknown[]).length > 0;
}

/** Token válido = forma correcta, hash existente, sin vencer y sin revocar. Si no, null (el motivo no se distingue). */
export async function resolveToken(token: string): Promise<ShareRow | null> {
  if (!isTokenShape(token)) return null;
  const res = await sb(`/rest/v1/training_share_links?token_hash=eq.${hashToken(token)}&select=*&limit=1`);
  const row = ((await res.json()) as ShareRow[])[0];
  if (!row || row.revoked_at || new Date(row.expires_at).getTime() <= Date.now()) return null;
  return row;
}

export async function markViewed(row: ShareRow): Promise<void> {
  try {
    await sb(`/rest/v1/training_share_links?id=eq.${row.id}`, {
      method: "PATCH",
      body: JSON.stringify({ last_viewed_at: new Date().toISOString(), view_count: row.view_count + 1 }),
    });
  } catch {
    /* el conteo es informativo */
  }
}

// ---------- contenido público ----------
export interface PublicClip {
  id: string;
  camara: string;
  tiempo: string;
  segundo: number;
  tecnica: string;
  variante: string | null;
  bloque: string;
  ejercicio: string;
  descripcion: string;
  restricciones: string[];
  confirmado: boolean;
  lado: "izquierda" | "derecha" | null;
  clip_url: string | null;
  thumb_url: string | null;
}
export interface PublicKeeperData {
  nombre: string;
  total: number;
  linkVenceEl: string;
  /** epoch ms en que vencen las URLs firmadas de los clips */
  urlsVencenEn: number;
  /** null = todos los clips del arquero */
  filtro: { tipo: Exclude<FilterType, "todos">; valor: string } | null;
  clips: PublicClip[];
}

export interface FilterOption {
  value: string;
  n: number;
}
export interface FilterOptions {
  total: number;
  bloques: FilterOption[];
  tecnicas: FilterOption[];
  acciones: FilterOption[];
}

type ClipWithPaths = PublicClip & { clip_path: string | null; thumb_path: string | null };

/**
 * Solo acciones del arquero, con decisión vigente (no deshecha) a su nombre.
 * Sin descartadas, sin otros arqueros, sin nombres de validadores ni datos de la revisión.
 * Bloque y técnica: valor efectivo (el del CT y, si no hay, el sugerido). Acción: la corregida o, si no, la original.
 */
async function keeperClips(keeper: KeeperLetter): Promise<{ nombre: string; clips: ClipWithPaths[] }> {
  const [allObs, keepers, validations, annotations] = await Promise.all([listObservations(), listKeepers(), listValidations(), listAnnotations()]);
  const decided = currentDecisions(validations);
  const anns = currentAnnotations(annotations);
  const mine = allObs.filter((o) => o.es_accion_arquero !== false && decided.get(o.id)?.final_keeper === keeper).sort(byCameraTime);
  const clips: ClipWithPaths[] = mine.map((o) => {
    const v = decided.get(o.id)!;
    const met = metodologiaDe(o, anns.get(o.id));
    const corr = (v.accion_corregida ?? "").trim();
    return {
      id: o.id,
      camara: cameraLabel(o.camara),
      tiempo: fmtTime(o.observacion_s),
      segundo: o.observacion_s,
      tecnica: tecnicaLabel(met.tecnica),
      variante: met.variante,
      bloque: bloqueLabel(met.bloque),
      ejercicio: o.tipo_tarea,
      descripcion: corr || o.accion || "",
      restricciones: met.restricciones,
      confirmado: met.confirmado,
      lado: o.is_simultaneous ? o.side : null,
      clip_url: null,
      thumb_url: null,
      clip_path: o.clip_path,
      thumb_path: o.thumb_path,
    };
  });
  return { nombre: keepers.find((k) => k.letter === keeper)?.name ?? "Arquero", clips };
}

function matches(c: PublicClip, type: FilterType, value: string | null): boolean {
  if (type === "todos") return true;
  if (type === "bloque") return c.bloque === value;
  if (type === "tecnica") return c.tecnica === value;
  return c.descripcion === value;
}

function tally(vals: string[]): FilterOption[] {
  const m = new Map<string, number>();
  for (const v of vals) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].map(([value, n]) => ({ value, n })).sort((a, b) => b.n - a.n || a.value.localeCompare(b.value, "es"));
}

/** Opciones de filtro (valores reales de este arquero, con su conteo de clips). */
export async function filterOptions(keeper: KeeperLetter): Promise<FilterOptions> {
  const { clips } = await keeperClips(keeper);
  return {
    total: clips.length,
    bloques: tally(clips.map((c) => c.bloque)),
    tecnicas: tally(clips.map((c) => c.tecnica)),
    acciones: tally(clips.map((c) => c.descripcion)),
  };
}

/** El filtro del link se aplica acá, en el servidor, ANTES de firmar: nunca salen clips fuera del filtro. */
export async function loadPublicKeeperData(row: ShareRow): Promise<PublicKeeperData> {
  const { nombre, clips: all } = await keeperClips(row.keeper);
  const type = row.filter_type ?? "todos";
  const kept = all.filter((c) => matches(c, type, row.filter_value));
  const urls = await signPaths(kept.flatMap((c) => [c.clip_path ?? "", c.thumb_path ?? ""]));
  const clips: PublicClip[] = kept.map(({ clip_path, thumb_path, ...c }) => ({
    ...c,
    clip_url: clip_path ? urls[clip_path] ?? null : null,
    thumb_url: thumb_path ? urls[thumb_path] ?? null : null,
  }));
  return {
    nombre,
    total: clips.length,
    linkVenceEl: row.expires_at,
    urlsVencenEn: Date.now() + (SIGNED_URL_TTL_S - 120) * 1000,
    filtro: type === "todos" ? null : { tipo: type, valor: row.filter_value ?? "" },
    clips,
  };
}

// ---------- rate limit simple (en memoria, por IP) ----------
const buckets = new Map<string, { n: number; reset: number }>();
export function rateLimited(key: string, max: number, windowMs = 60_000): boolean {
  const now = Date.now();
  if (buckets.size > 5000) for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  b.n++;
  return b.n > max;
}
export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  return (xff ? xff.split(",")[0].trim() : req.headers.get("x-real-ip")) || "desconocida";
}
