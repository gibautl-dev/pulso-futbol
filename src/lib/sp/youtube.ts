import "server-only";
import type { SpVideo } from "./catalog";
import { getCache, putCache } from "./store";

// YouTube Data API v3: solo search.list (metadatos públicos) + embed oficial. Nunca se descarga ni se re-hostea video.
const TTL_MS = 24 * 3600 * 1000;
const mem = new Map<string, { at: number; value: { items: SpVideo[]; next?: string } }>();
// Tope de llamadas nuevas a la API por proceso (cada search.list cuesta 100 unidades de una cuota diaria de 10.000).
const calls: number[] = [];
const MAX_CALLS_PER_HOUR = 40;

export function youtubeLive(): boolean {
  return !!(process.env.YOUTUBE_API_KEY ?? "").trim();
}

function decode(s: string): string {
  return s
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/** Mes de corte redondeado al día, para que la clave de caché sea estable durante el día. */
function publishedAfter(months: number): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().replace(".000Z", "Z");
}

export type SearchResult = { items: SpVideo[]; next?: string; source: "api" | "cache" | "cache-stale" | "none"; fetchedAt?: string; message?: string };

export async function searchVideos(q: string, months: number, order: "relevance" | "date", pageToken?: string): Promise<SearchResult> {
  const key = ["v1", q.toLowerCase(), months, order, pageToken ?? ""].join("|");
  const m = mem.get(key);
  if (m && Date.now() - m.at < TTL_MS) return { ...m.value, source: "cache", fetchedAt: new Date(m.at).toISOString() };

  let cached: Awaited<ReturnType<typeof getCache>> = null;
  try {
    cached = await getCache(key);
  } catch (e) {
    console.error("sp cache read", e instanceof Error ? e.message : e);
  }
  const fresh = cached && Date.now() - new Date(cached.fetched_at).getTime() < TTL_MS;
  if (cached && (fresh || !youtubeLive())) {
    mem.set(key, { at: new Date(cached.fetched_at).getTime(), value: cached.results });
    return { ...cached.results, source: fresh ? "cache" : "cache-stale", fetchedAt: cached.fetched_at };
  }
  const apiKey = (process.env.YOUTUBE_API_KEY ?? "").trim();
  if (!apiKey) {
    return { items: [], source: "none", message: "Búsqueda en vivo pendiente: falta cargar YOUTUBE_API_KEY en el servidor. Se muestran solo las búsquedas ya precargadas." };
  }
  const now = Date.now();
  while (calls.length && now - calls[0] > 3600_000) calls.shift();
  if (calls.length >= MAX_CALLS_PER_HOUR) {
    if (cached) return { ...cached.results, source: "cache-stale", fetchedAt: cached.fetched_at };
    return { items: [], source: "none", message: "Se alcanzó el tope horario de búsquedas para cuidar la cuota de YouTube. Probá en un rato." };
  }
  calls.push(now);
  const p = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    maxResults: "12",
    order,
    q,
    publishedAfter: publishedAfter(months),
    relevanceLanguage: "es",
    key: apiKey,
  });
  if (pageToken) p.set("pageToken", pageToken);
  const res = await fetch("https://www.googleapis.com/youtube/v3/search?" + p.toString(), { cache: "no-store" });
  if (!res.ok) {
    console.error("youtube search", res.status);
    if (cached) return { ...cached.results, source: "cache-stale", fetchedAt: cached.fetched_at };
    return { items: [], source: "none", message: "YouTube no respondió (" + res.status + "). Probá de nuevo más tarde." };
  }
  type Item = { id: { videoId?: string }; snippet: { title: string; channelTitle: string; publishedAt: string; thumbnails: Record<string, { url: string }> } };
  const data = (await res.json()) as { items?: Item[]; nextPageToken?: string };
  const items: SpVideo[] = (data.items ?? [])
    .filter((i) => i.id.videoId)
    .map((i) => ({
      id: i.id.videoId as string,
      title: decode(i.snippet.title),
      channel: decode(i.snippet.channelTitle),
      publishedAt: i.snippet.publishedAt,
      thumb: (i.snippet.thumbnails.medium ?? i.snippet.thumbnails.high ?? i.snippet.thumbnails.default)?.url ?? "",
    }));
  const value = { items, ...(data.nextPageToken ? { next: data.nextPageToken } : {}) };
  mem.set(key, { at: Date.now(), value });
  try {
    await putCache(key, value);
  } catch (e) {
    console.error("sp cache write", e instanceof Error ? e.message : e);
  }
  return { ...value, source: "api", fetchedAt: new Date().toISOString() };
}
