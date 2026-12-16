import "server-only";
import type { SpEntity, SpIdea, SpKind, SpVideo, SpWatchTeam } from "./catalog";

// Acceso server-side a las tablas sp_* (service key). Nunca importar desde componentes cliente.
function env(name: string): string {
  return (process.env[name] ?? "").trim();
}
export function spConfigured(): boolean {
  return !!env("SUPABASE_URL") && !!env("SUPABASE_SERVICE_KEY");
}

async function sb(pathname: string, init: RequestInit = {}): Promise<Response> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  const headers: Record<string, string> = {
    apikey: key,
    "Content-Type": "application/json",
    ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
    ...((init.headers as Record<string, string>) ?? {}),
  };
  const res = await fetch(url + pathname, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    throw new Error("Supabase " + res.status + " en " + pathname.split("?")[0] + ": " + body);
  }
  return res;
}

// ---------- entidades seguidas ----------
export async function listEntities(kinds?: SpKind[]): Promise<SpEntity[]> {
  const f = kinds?.length ? "&kind=in.(" + kinds.join(",") + ")" : "";
  const res = await sb("/rest/v1/sp_tracked_entities?select=*&order=kind.asc,name.asc" + f);
  return (await res.json()) as SpEntity[];
}
export async function createEntity(e: Pick<SpEntity, "kind" | "name" | "team" | "nation" | "competition" | "window_months" | "notes" | "created_by">): Promise<SpEntity> {
  const res = await sb("/rest/v1/sp_tracked_entities?on_conflict=kind,name", {
    method: "POST",
    headers: { Prefer: "return=representation,resolution=merge-duplicates" },
    body: JSON.stringify({ ...e, active: true }),
  });
  return ((await res.json()) as SpEntity[])[0];
}
export async function updateEntity(id: number, patch: Partial<Pick<SpEntity, "active" | "team" | "window_months" | "notes">>): Promise<SpEntity | null> {
  const res = await sb("/rest/v1/sp_tracked_entities?id=eq." + id, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(patch) });
  return ((await res.json()) as SpEntity[])[0] ?? null;
}

// ---------- ligas y equipos elegidos ----------
export async function listWatchTeams(): Promise<SpWatchTeam[]> {
  const res = await sb("/rest/v1/sp_watch_teams?select=*&active=eq.true&order=league.asc,team.asc");
  return (await res.json()) as SpWatchTeam[];
}
export async function upsertWatchTeam(league: string, team: string, origin: "manual" | "sugerencia_ia"): Promise<SpWatchTeam> {
  const res = await sb("/rest/v1/sp_watch_teams?on_conflict=league,team", {
    method: "POST",
    headers: { Prefer: "return=representation,resolution=merge-duplicates" },
    body: JSON.stringify({ league, team, origin, active: true }),
  });
  return ((await res.json()) as SpWatchTeam[])[0];
}
/** Sacar un equipo de la selección: se desactiva (no se borra). */
export async function deactivateWatchTeam(id: number): Promise<void> {
  await sb("/rest/v1/sp_watch_teams?id=eq." + id, { method: "PATCH", body: JSON.stringify({ active: false }) });
}

// ---------- ideas ----------
export async function listIdeas(): Promise<SpIdea[]> {
  const res = await sb("/rest/v1/sp_ideas?select=*&order=created_at.desc&limit=1000");
  return (await res.json()) as SpIdea[];
}
export async function createIdea(i: Omit<SpIdea, "id" | "created_at">): Promise<SpIdea> {
  const res = await sb("/rest/v1/sp_ideas", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(i) });
  return ((await res.json()) as SpIdea[])[0];
}
export async function deleteIdea(id: number): Promise<boolean> {
  const res = await sb("/rest/v1/sp_ideas?id=eq." + id, { method: "DELETE", headers: { Prefer: "return=representation" } });
  return ((await res.json()) as unknown[]).length > 0;
}

// ---------- caché de búsquedas ----------
export async function getCache(key: string): Promise<{ results: { items: SpVideo[]; next?: string }; fetched_at: string } | null> {
  const res = await sb("/rest/v1/sp_video_cache?select=results,fetched_at&query_key=eq." + encodeURIComponent(key));
  const rows = (await res.json()) as { results: { items: SpVideo[]; next?: string }; fetched_at: string }[];
  return rows[0] ?? null;
}
export async function putCache(key: string, results: { items: SpVideo[]; next?: string }): Promise<void> {
  await sb("/rest/v1/sp_video_cache?on_conflict=query_key", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ query_key: key, results, fetched_at: new Date().toISOString() }),
  });
}
