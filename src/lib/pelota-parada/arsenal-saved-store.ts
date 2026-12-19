import "server-only";
import { ARSENAL_IDEA_BY_ID, type ArsenalCornerId } from "./arsenal-ideas";

export interface SavedArsenalIdea {
  id: string;
  idea_key: ArsenalCornerId;
  module: string;
  title: string;
  match_label: string;
  source_url: string;
  notes: string | null;
  saved_at: string;
}

const MODULE = "arsenal_corners";

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

export function arsenalStoreConfigured(): boolean {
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

export async function listSavedArsenalIdeas(): Promise<SavedArsenalIdea[]> {
  const res = await sb(
    `/rest/v1/sp_training_saved_ideas?select=id,idea_key,module,title,match_label,source_url,notes,saved_at&module=eq.${MODULE}&order=saved_at.desc`,
  );
  return (await res.json()) as SavedArsenalIdea[];
}

export async function listSavedArsenalIdeasSafe(): Promise<SavedArsenalIdea[]> {
  if (!arsenalStoreConfigured()) return [];
  try {
    return await listSavedArsenalIdeas();
  } catch (e) {
    console.error("arsenal saved ideas list safe", e instanceof Error ? e.message : e);
    return [];
  }
}

export async function saveArsenalIdea(ideaKey: ArsenalCornerId, notes?: string | null): Promise<SavedArsenalIdea> {
  const meta = ARSENAL_IDEA_BY_ID[ideaKey];
  const payload = {
    idea_key: meta.id,
    module: MODULE,
    title: meta.title,
    match_label: meta.matchLabel,
    source_url: meta.videoUrl,
    notes: notes ? notes.trim().slice(0, 400) : null,
    saved_at: new Date().toISOString(),
  };
  const res = await sb("/rest/v1/sp_training_saved_ideas?on_conflict=idea_key", {
    method: "POST",
    headers: { Prefer: "return=representation,resolution=merge-duplicates" },
    body: JSON.stringify(payload),
  });
  const rows = (await res.json()) as SavedArsenalIdea[];
  return rows[0];
}

export async function removeSavedArsenalIdea(ideaKey: ArsenalCornerId): Promise<void> {
  await sb(
    `/rest/v1/sp_training_saved_ideas?idea_key=eq.${encodeURIComponent(ideaKey)}&module=eq.${MODULE}`,
    { method: "DELETE" },
  );
}
