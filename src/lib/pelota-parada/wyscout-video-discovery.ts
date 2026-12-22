import "server-only";
import { youtubeLive } from "@/lib/sp/youtube";
import {
  listWyscoutIndexSafe,
  listWyscoutMatchResourcesSafe,
  listWyscoutVideoCandidatesSafe,
  normalizeExternalLinks,
  sbHeaders,
  type WyscoutCandidateClassification,
  type WyscoutDiscoveryError,
  type WyscoutDiscoveryRun,
  type WyscoutDiscoveryStatus,
  type WyscoutExternalLink,
  type WyscoutIndexItem,
  type WyscoutMatchResource,
  type WyscoutVideoCandidate,
} from "./wyscout-index";

// Motor de búsqueda y vinculación automática de videos públicos para el índice privado.
// Nunca accede a Wyscout, nunca descarga ni incrusta medios y no contiene datos del índice en código.

const FETCH_TIMEOUT_MS = 4500;
const YOUTUBE_API_TIMEOUT_MS = 9000;
const WEB_PUBLIC_TIMEOUT_MS = 8000;
const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

// Diccionario genérico de nombres alternativos de selecciones FIFA (ES / EN / PT) para consultas multilingües.
const TEAM_ALIASES: Record<string, string[]> = {
  argentina: ["Argentina", "ARG"],
  uruguay: ["Uruguay", "Uruguai", "URU"],
  brazil: ["Brazil", "Brasil", "BRA"],
  brasil: ["Brasil", "Brazil", "BRA"],
  paraguay: ["Paraguay", "Paraguai", "PAR"],
  chile: ["Chile", "CHI"],
  colombia: ["Colombia", "Colômbia", "COL"],
  ecuador: ["Ecuador", "Equador", "ECU"],
  peru: ["Peru", "Perú", "PER"],
  bolivia: ["Bolivia", "Bolívia", "BOL"],
  venezuela: ["Venezuela", "VEN"],
  japan: ["Japan", "Japón", "Japon", "Japão", "Japao", "JPN"],
  singapore: ["Singapore", "Singapur", "Singapura", "SGP"],
  "dominican republic": [
    "Dominican Republic",
    "República Dominicana",
    "Republica Dominicana",
    "Rep. Dominicana",
    "Dominicana",
    "DOM",
  ],
  mexico: ["Mexico", "México", "MEX"],
  "united states": ["United States", "Estados Unidos", "USA", "EEUU"],
  canada: ["Canada", "Canadá", "CAN"],
  spain: ["Spain", "España", "Espanha", "ESP"],
  france: ["France", "Francia", "França", "FRA"],
  england: ["England", "Inglaterra", "ENG"],
  germany: ["Germany", "Alemania", "Alemanha", "GER"],
  italy: ["Italy", "Italia", "Itália", "ITA"],
  portugal: ["Portugal", "POR"],
  netherlands: ["Netherlands", "Países Bajos", "Holanda", "NED"],
  croatia: ["Croatia", "Croacia", "Croácia", "CRO"],
  morocco: ["Morocco", "Marruecos", "Marrocos", "MAR"],
  "south korea": ["South Korea", "Corea del Sur", "Coreia do Sul", "KOR"],
  australia: ["Australia", "Austrália", "AUS"],
  "saudi arabia": ["Saudi Arabia", "Arabia Saudita", "Arábia Saudita", "KSA"],
  "costa rica": ["Costa Rica", "CRC"],
  panama: ["Panama", "Panamá", "PAN"],
  honduras: ["Honduras", "HON"],
};

const EXCLUDED_YOUTH_OR_OTHER_RE =
  /\b(sub[\s-]?1[56789]|sub[\s-]?2[0123]|u[\s-]?1[56789]|u[\s-]?2[0123]|juvenil(?:es)?|youth|femenin[ao]s?|women(?:'s)?|woman|ladies|futsal|beach\s+soccer|f[uú]tbol\s+playa|f[uú]tbol\s+sala|reserva|ol[ií]mpic[ao]|preol[ií]mpico)\b/i;

const EXCLUDED_SIMULATION_RE =
  /\b(ea\s*fc|fc\s*2[4567]|fifa\s*2[0-7]|fifa\s*mobile|efootball|pes\s*20\d\d|pro\s+evolution|gameplay|simulaci[oó]n|simulation|virtual|career\s+mode|modo\s+carrera|ps5|xbox|dream\s+league|dls|football\s+manager|fm\s*2[4567])\b/i;

const TRUSTED_CHANNEL_OR_DOMAIN_RE =
  /(auftv|auf\b|cbf|cbf\s*tv|tyc\s*sports|espn|dsports|directv|telefe|tv\s*p[uú]blica|globo|ge\.globo|sportv|caz[eé]\s*tv|apf|tigo\s*sports|jfa|jfatv|fas\b|conmebol|fifa|fox\s*sports|tnt\s*sports|bolavip|ol[eé])/i;

const HIGHLIGHT_WORDS_RE =
  /\b(resumen|highlights?|goles|compacto|melhores\s+momentos|extended\s+highlights|full\s+highlights|all\s+goals|todos\s+los\s+goles|síntesis|sintesis)\b/i;

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

export function normalizeFold(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      const v = u.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts.length >= 2 && (parts[0] === "shorts" || parts[0] === "live" || parts[0] === "embed")) {
        return /^[A-Za-z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function canonicalizeVideoUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!/^https:\/\//i.test(trimmed)) return null;
  const ytId = extractYouTubeId(trimmed);
  if (ytId) return "youtube:" + ytId;
  try {
    const u = new URL(trimmed);
    const dropParams = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid", "si", "pp"];
    for (const p of dropParams) u.searchParams.delete(p);
    let out = u.toString();
    if (out.endsWith("/") && u.pathname !== "/") out = out.slice(0, -1);
    return out;
  } catch {
    return null;
  }
}

export function buildTimestampedUrl(rawUrl: string, timestampSeconds: number | null): string {
  const ytId = extractYouTubeId(rawUrl);
  if (ytId) {
    const base = "https://www.youtube.com/watch?v=" + ytId;
    return timestampSeconds != null && timestampSeconds > 0 ? base + "&t=" + Math.floor(timestampSeconds) + "s" : base;
  }
  return rawUrl.trim();
}

export function parseTimeInputToSeconds(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0 || input > 14400) return null;
    return Math.floor(input);
  }
  const s = input.trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    return n >= 0 && n <= 14400 ? n : null;
  }
  const parts = s.split(":").map((p) => p.trim());
  if (parts.length === 2 && /^\d{1,3}$/.test(parts[0]) && /^\d{1,2}$/.test(parts[1])) {
    const m = Number(parts[0]);
    const sec = Number(parts[1]);
    if (sec < 60 && m * 60 + sec <= 14400) return m * 60 + sec;
  }
  if (parts.length === 3 && /^\d{1,2}$/.test(parts[0]) && /^\d{1,2}$/.test(parts[1]) && /^\d{1,2}$/.test(parts[2])) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const sec = Number(parts[2]);
    if (m < 60 && sec < 60 && h * 3600 + m * 60 + sec <= 14400) return h * 3600 + m * 60 + sec;
  }
  return null;
}

export function formatSecondsClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return String(m) + ":" + String(rem).padStart(2, "0");
}

export function isExcludedContent(text: string): { excluded: boolean; reason?: string } {
  if (EXCLUDED_SIMULATION_RE.test(text)) {
    return { excluded: true, reason: "simulación / videojuego" };
  }
  if (EXCLUDED_YOUTH_OR_OTHER_RE.test(text)) {
    return { excluded: true, reason: "juvenil / femenino / otra modalidad" };
  }
  return { excluded: false };
}

export function isGeoBlockedInArgentina(restriction?: { allowed?: string[]; blocked?: string[] } | null): boolean {
  if (!restriction) return false;
  if (Array.isArray(restriction.blocked) && restriction.blocked.includes("AR")) return true;
  if (Array.isArray(restriction.allowed) && restriction.allowed.length > 0 && !restriction.allowed.includes("AR")) return true;
  return false;
}

export function parseMatchTeams(partidoMarcador: string): { home: string; away: string; score: string | null } {
  const [teamsPart, scorePart] = partidoMarcador.split(",").map((s) => s.trim());
  const parts = (teamsPart ?? "").split(/\s+-\s+|\s+vs\.?\s+/i).map((s) => s.trim());
  return {
    home: parts[0] ?? partidoMarcador.trim(),
    away: parts[1] ?? "",
    score: scorePart ?? null,
  };
}

function teamAliasesFor(teamName: string): string[] {
  const key = normalizeFold(teamName);
  const list = TEAM_ALIASES[key] ?? [teamName.trim()];
  const set = new Set<string>([teamName.trim(), ...list]);
  return Array.from(set).filter(Boolean);
}

function extractYearFromDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const m = dateStr.match(/\b(20\d{2})\b/);
  return m ? m[1] : null;
}

function parseIsoDurationSeconds(iso: string | undefined): number | null {
  if (!iso) return null;
  const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

export function parseChaptersFromDescription(description: string): Array<{ seconds: number; label: string }> {
  const chapters: Array<{ seconds: number; label: string }> = [];
  for (const rawLine of description.split(/\r?\n/)) {
    const line = rawLine.trim();
    const m = line.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s*[-–—|:]?\s*(.{3,120})$/);
    if (!m) continue;
    const h = m[1] ? Number(m[1]) : 0;
    const min = Number(m[2]);
    const sec = Number(m[3]);
    if (min >= 60 || sec >= 60) continue;
    chapters.push({ seconds: h * 3600 + min * 60 + sec, label: m[4].trim() });
  }
  return chapters;
}

export interface DiscoveredMedia {
  url: string;
  canonical_url: string;
  source: "youtube_api" | "youtube_public" | "web_public" | "match_resource";
  source_channel: string | null;
  title: string;
  description: string;
  published_at: string | null;
  duration_seconds: number | null;
  ar_available: boolean;
  chapters: Array<{ seconds: number; label: string }>;
  is_known_match_summary?: boolean;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = FETCH_TIMEOUT_MS,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: ctrl.signal,
      cache: "no-store",
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "es-AR,es;q=0.9,en;q=0.7",
        ...(init.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchYouTubeOEmbed(videoId: string): Promise<{ title: string; author_name: string } | null> {
  try {
    const res = await fetchWithTimeout(
      "https://www.youtube.com/oembed?url=" +
        encodeURIComponent("https://www.youtube.com/watch?v=" + videoId) +
        "&format=json",
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; author_name?: string };
    if (!data.title) return null;
    return { title: data.title, author_name: data.author_name ?? "" };
  } catch {
    return null;
  }
}

async function inspectYouTubeWatchPage(videoId: string): Promise<{
  arAvailable: boolean;
  description: string;
  durationSeconds: number | null;
  publishDate: string | null;
  blockedReason?: string;
} | null> {
  try {
    const res = await fetchWithTimeout("https://www.youtube.com/watch?v=" + videoId + "&gl=AR&hl=es");
    if (!res.ok) return null;
    const html = await res.text();
    const statusMatch = html.match(/"playabilityStatus":\{"status":"([^"]+)"(?:,"reason":"([^"]*)")?/);
    const status = statusMatch?.[1] ?? "OK";
    const reason = statusMatch?.[2] ?? "";
    if (status === "UNPLAYABLE" || status === "ERROR") {
      return {
        arAvailable: false,
        description: "",
        durationSeconds: null,
        publishDate: null,
        blockedReason: reason || status,
      };
    }
    const descMatch = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
    let description = "";
    if (descMatch?.[1]) {
      try {
        description = JSON.parse('"' + descMatch[1] + '"') as string;
      } catch {
        description = descMatch[1];
      }
    }
    const durMatch = html.match(/"lengthSeconds":"(\d+)"/);
    const pubMatch = html.match(/"publishDate":"([^"]+)"/);
    return {
      arAvailable: true,
      description,
      durationSeconds: durMatch ? Number(durMatch[1]) : null,
      publishDate: pubMatch ? pubMatch[1] : null,
    };
  } catch {
    return null;
  }
}

async function searchYouTubeApi(
  queries: string[],
  errors: WyscoutDiscoveryError[],
  matchLabel: string,
): Promise<DiscoveredMedia[]> {
  const apiKey = env("YOUTUBE_API_KEY");
  if (!apiKey) return [];
  const foundIds = new Set<string>();
  const out: DiscoveredMedia[] = [];
  let apiFailed = false;

  for (const q of queries.slice(0, 3)) {
    try {
      const p = new URLSearchParams({
        part: "snippet",
        type: "video",
        maxResults: "8",
        regionCode: "AR",
        relevanceLanguage: "es",
        q,
        key: apiKey,
      });
      const res = await fetchWithTimeout("https://www.googleapis.com/youtube/v3/search?" + p.toString());
      if (!res.ok) {
        apiFailed = true;
        errors.push({
          source: "youtube_api",
          code: "http_" + res.status,
          message: "YouTube Data API search devolvió HTTP " + res.status + ".",
          match: matchLabel,
        });
        continue;
      }
      const data = (await res.json()) as { items?: Array<{ id?: { videoId?: string } }> };
      for (const it of data.items ?? []) {
        if (it.id?.videoId) foundIds.add(it.id.videoId);
      }
    } catch {
      // Reintento único con timeout más amplio ante cortes o abortos transitorios.
      try {
        const p = new URLSearchParams({
          part: "snippet",
          type: "video",
          maxResults: "8",
          regionCode: "AR",
          relevanceLanguage: "es",
          q,
          key: apiKey,
        });
        const res = await fetchWithTimeout(
          "https://www.googleapis.com/youtube/v3/search?" + p.toString(),
          {},
          YOUTUBE_API_TIMEOUT_MS,
        );
        if (res.ok) {
          const data = (await res.json()) as { items?: Array<{ id?: { videoId?: string } }> };
          for (const it of data.items ?? []) {
            if (it.id?.videoId) foundIds.add(it.id.videoId);
          }
        } else {
          apiFailed = true;
          errors.push({
            source: "youtube_api",
            code: "http_" + res.status,
            message: "YouTube Data API search devolvió HTTP " + res.status + ".",
            match: matchLabel,
          });
        }
      } catch (e2) {
        apiFailed = true;
        errors.push({
          source: "youtube_api",
          code: "network_error",
          message:
            "YouTube Data API no respondió (" +
            (e2 instanceof Error ? e2.message : "error de red") +
            "); se usó la búsqueda pública de YouTube como respaldo.",
          match: matchLabel,
        });
      }
    }
  }

  if (foundIds.size === 0) return out;
  try {
    const p = new URLSearchParams({
      part: "snippet,contentDetails,status",
      id: Array.from(foundIds).slice(0, 15).join(","),
      key: apiKey,
    });
    const res = await fetchWithTimeout("https://www.googleapis.com/youtube/v3/videos?" + p.toString());
    if (!res.ok) {
      errors.push({
        source: "youtube_api",
        code: "videos_http_" + res.status,
        message: "YouTube Data API videos.list devolvió HTTP " + res.status + ".",
        match: matchLabel,
      });
      return out;
    }
    type VideoItem = {
      id: string;
      snippet?: { title?: string; description?: string; channelTitle?: string; publishedAt?: string };
      contentDetails?: { duration?: string; regionRestriction?: { allowed?: string[]; blocked?: string[] } };
      status?: { privacyStatus?: string };
    };
    const data = (await res.json()) as { items?: VideoItem[] };
    for (const v of data.items ?? []) {
      if (v.status?.privacyStatus && v.status.privacyStatus !== "public") continue;
      if (isGeoBlockedInArgentina(v.contentDetails?.regionRestriction)) continue;
      const desc = v.snippet?.description ?? "";
      out.push({
        url: "https://www.youtube.com/watch?v=" + v.id,
        canonical_url: "youtube:" + v.id,
        source: "youtube_api",
        source_channel: v.snippet?.channelTitle ?? null,
        title: v.snippet?.title ?? "",
        description: desc,
        published_at: v.snippet?.publishedAt ?? null,
        duration_seconds: parseIsoDurationSeconds(v.contentDetails?.duration),
        ar_available: true,
        chapters: parseChaptersFromDescription(desc),
      });
    }
  } catch (e) {
    errors.push({
      source: "youtube_api",
      code: "videos_network_error",
      message: e instanceof Error ? e.message : "Error de red en videos.list de YouTube.",
      match: matchLabel,
    });
  }
  (out as DiscoveredMedia[] & { apiFailed?: boolean }).apiFailed = apiFailed;
  return out;
}

function extractVideosFromYtInitialData(html: string): Array<{
  videoId: string;
  title: string;
  channel: string;
  publishedText: string;
  lengthText: string;
}> {
  const results: Array<{ videoId: string; title: string; channel: string; publishedText: string; lengthText: string }> = [];
  const marker = "var ytInitialData = ";
  const startIdx = html.indexOf(marker);
  if (startIdx < 0) return results;
  const jsonStart = startIdx + marker.length;
  const endIdx = html.indexOf(";</script>", jsonStart);
  if (endIdx < 0) return results;
  try {
    const raw = html.slice(jsonStart, endIdx);
    const parsed = JSON.parse(raw) as unknown;
    const seen = new Set<string>();
    const walk = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) {
        for (const el of node) walk(el);
        return;
      }
      const obj = node as Record<string, unknown>;
      if (obj.videoRenderer && typeof obj.videoRenderer === "object") {
        const vr = obj.videoRenderer as Record<string, unknown>;
        const videoId = typeof vr.videoId === "string" ? vr.videoId : "";
        if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId) && !seen.has(videoId)) {
          seen.add(videoId);
          const titleRuns = (vr.title as { runs?: Array<{ text?: string }> } | undefined)?.runs;
          const title = Array.isArray(titleRuns) ? titleRuns.map((r) => r.text ?? "").join("") : "";
          const ownerRuns = (vr.ownerText as { runs?: Array<{ text?: string }> } | undefined)?.runs;
          const channel = Array.isArray(ownerRuns) ? ownerRuns.map((r) => r.text ?? "").join("") : "";
          const publishedText =
            typeof (vr.publishedTimeText as { simpleText?: string } | undefined)?.simpleText === "string"
              ? (vr.publishedTimeText as { simpleText: string }).simpleText
              : "";
          const lengthText =
            typeof (vr.lengthText as { simpleText?: string } | undefined)?.simpleText === "string"
              ? (vr.lengthText as { simpleText: string }).simpleText
              : "";
          if (title) results.push({ videoId, title, channel, publishedText, lengthText });
        }
      }
      for (const val of Object.values(obj)) walk(val);
    };
    walk(parsed);
  } catch {
    return results;
  }
  return results;
}

async function searchYouTubePublicHtml(
  queries: string[],
  errors: WyscoutDiscoveryError[],
  matchLabel: string,
): Promise<DiscoveredMedia[]> {
  const out: DiscoveredMedia[] = [];
  const seen = new Set<string>();
  let gotAnyHtml = false;
  let blocked = false;

  for (const q of queries.slice(0, 2)) {
    try {
      const url = "https://www.youtube.com/results?search_query=" + encodeURIComponent(q) + "&gl=AR&hl=es";
      const res = await fetchWithTimeout(url);
      if (!res.ok) {
        blocked = true;
        errors.push({
          source: "youtube_public",
          code: "http_" + res.status,
          message: "Búsqueda pública de YouTube respondió HTTP " + res.status + ".",
          match: matchLabel,
        });
        continue;
      }
      const html = await res.text();
      if (/consent\.youtube\.com|Before you continue to YouTube/i.test(html) && !html.includes("ytInitialData")) {
        blocked = true;
        errors.push({
          source: "youtube_public",
          code: "consent_wall",
          message: "YouTube solicitó pantalla de consentimiento desde el servidor.",
          match: matchLabel,
        });
        continue;
      }
      gotAnyHtml = true;
      const items = extractVideosFromYtInitialData(html);
      for (const it of items.slice(0, 8)) {
        if (seen.has(it.videoId)) continue;
        seen.add(it.videoId);
        out.push({
          url: "https://www.youtube.com/watch?v=" + it.videoId,
          canonical_url: "youtube:" + it.videoId,
          source: "youtube_public",
          source_channel: it.channel || null,
          title: it.title,
          description: it.publishedText,
          published_at: null,
          duration_seconds: parseTimeInputToSeconds(it.lengthText),
          ar_available: true,
          chapters: [],
        });
      }
    } catch (e) {
      errors.push({
        source: "youtube_public",
        code: "network_error",
        message: e instanceof Error ? e.message : "Timeout o error consultando búsqueda pública de YouTube.",
        match: matchLabel,
      });
    }
  }

  if (!gotAnyHtml && !blocked && out.length === 0) {
    errors.push({
      source: "youtube_public",
      code: "empty_response",
      message: "Sin resultados parseables en búsqueda pública de YouTube.",
      match: matchLabel,
    });
  }
  return out;
}

// Búsqueda web complementaria (DuckDuckGo HTML). Es una fuente OPCIONAL: desde servidores en la nube
// DuckDuckGo suele responder con un desafío anti-bot (HTTP 202) o retener la conexión hasta que vence el
// timeout ("This operation was aborted"). Esos casos no son fallas de la corrida: no se cargan como error
// y la cobertura la cubren la API de YouTube (si hay key), la búsqueda pública de YouTube y los recursos
// verificados del partido. Tras el primer bloqueo/timeout se desactiva para el resto de la corrida.
interface WebPublicState {
  unavailable: boolean;
  reason: string | null;
}

async function searchDuckDuckGoPublic(
  query: string,
  state: WebPublicState,
): Promise<DiscoveredMedia[]> {
  const out: DiscoveredMedia[] = [];
  if (state.unavailable) return out;
  try {
    const res = await fetchWithTimeout(
      "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query),
      {},
      WEB_PUBLIC_TIMEOUT_MS,
    );
    const html = await res.text();
    const challenged =
      res.status === 202 ||
      (!html.includes("result__a") && /anomaly|challenge|bots use DuckDuckGo/i.test(html));
    if (!res.ok || challenged) {
      state.unavailable = true;
      state.reason = challenged
        ? "desafío anti-bot (HTTP " + res.status + ")"
        : "HTTP " + res.status;
      return out;
    }
    const linkRe = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    const seen = new Set<string>();
    while ((m = linkRe.exec(html)) !== null && out.length < 6) {
      let href = m[1].replace(/&amp;/g, "&");
      if (href.startsWith("//duckduckgo.com/l/?") || href.includes("uddg=")) {
        try {
          const u = new URL(href.startsWith("//") ? "https:" + href : href);
          const uddg = u.searchParams.get("uddg");
          if (uddg) href = uddg;
        } catch {
          continue;
        }
      }
      const canonical = canonicalizeVideoUrl(href);
      if (!canonical || seen.has(canonical)) continue;
      seen.add(canonical);
      const title = m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const ytId = extractYouTubeId(href);
      if (ytId) {
        const oembed = await fetchYouTubeOEmbed(ytId);
        out.push({
          url: "https://www.youtube.com/watch?v=" + ytId,
          canonical_url: "youtube:" + ytId,
          source: "web_public",
          source_channel: oembed?.author_name || null,
          title: oembed?.title || title,
          description: "",
          published_at: null,
          duration_seconds: null,
          ar_available: true,
          chapters: [],
        });
      } else if (TRUSTED_CHANNEL_OR_DOMAIN_RE.test(href)) {
        out.push({
          url: href,
          canonical_url: canonical,
          source: "web_public",
          source_channel: new URL(href).hostname.replace(/^www\./, ""),
          title,
          description: "",
          published_at: null,
          duration_seconds: null,
          ar_available: true,
          chapters: [],
        });
      }
    }
  } catch (e) {
    // Timeout/aborto o error de red: se desactiva para el resto de la corrida (evita esperar en cada partido).
    state.unavailable = true;
    const msg = e instanceof Error ? e.message : "error de red";
    state.reason = /abort/i.test(msg) ? "timeout de " + WEB_PUBLIC_TIMEOUT_MS / 1000 + " s" : msg;
  }
  return out;
}

function matchesBothTeams(textFold: string, homeAliases: string[], awayAliases: string[]): boolean {
  const hasHome = homeAliases.some((a) => a.length >= 3 && textFold.includes(normalizeFold(a)));
  const hasAway = awayAliases.some((a) => a.length >= 3 && textFold.includes(normalizeFold(a)));
  return hasHome && hasAway;
}

const EXCLUDED_WRONG_COMPETITION_RE =
  /\b(world\s+cup|copa\s+mundial|mundial\s+de\s+la\s+fifa|eliminatorias|copa\s+am[eé]rica|world\s+cup\s+qualifiers)\b/i;

function isYearCompatible(media: DiscoveredMedia, matchYear: string | null): boolean {
  if (!matchYear) return true;
  const pubYear = media.published_at ? extractYearFromDate(media.published_at) : null;
  if (pubYear && pubYear !== matchYear) return false;
  const titleYears: string[] = media.title.match(/\b(19\d{2}|20\d{2})\b/g) ?? [];
  if (titleYears.length > 0 && !titleYears.includes(matchYear)) return false;
  return true;
}

function isScoreAndCompetitionCompatible(media: DiscoveredMedia, item: WyscoutIndexItem): boolean {
  if (media.is_known_match_summary) return true;
  if (EXCLUDED_WRONG_COMPETITION_RE.test(media.title)) return false;
  const allowedScores = new Set<string>();
  const addScore = (s: string | null | undefined) => {
    if (!s) return;
    const m = s.match(/(\d+)\s*[-–:]\s*(\d+)/);
    if (!m) return;
    allowedScores.add(m[1] + "-" + m[2]);
    allowedScores.add(m[2] + "-" + m[1]);
  };
  addScore(item.resultado);
  addScore(item.partido_metadata?.marcador_oficial);
  addScore(item.partido_metadata?.marcador_proveedor);
  if (allowedScores.size === 0) return true;
  const matches = media.title.matchAll(/(?:^|[\s(|\[.,])(\d)\s*[-–]\s*(\d)(?=$|[\s)|\].,!])/g);
  const found: string[] = [];
  for (const m of matches) found.push(m[1] + "-" + m[2]);
  if (found.length > 0 && !found.some((s) => allowedScores.has(s))) {
    return false;
  }
  return true;
}

function eventTypeKeywords(tipo: string): string[] {
  const f = normalizeFold(tipo);
  if (f.includes("corner") || f.includes("corne")) {
    return ["corner", "tiro de esquina", "escanteio", "saque de esquina"];
  }
  if (f.includes("tiro libre")) {
    return ["tiro libre", "free kick", "falta", "tiro livre"];
  }
  if (f.includes("penal")) {
    return ["penal", "penalty", "penalti"];
  }
  return [f];
}

function executorSurname(name: string | null | undefined): string | null {
  if (!name) return null;
  const clean = normalizeFold(name).replace(/[^a-z0-9\s]/g, "").trim();
  if (!clean || clean.includes("no consta")) return null;
  const parts = clean.split(" ").filter((p) => p.length >= 4);
  return parts.length > 0 ? parts[parts.length - 1] : null;
}

function eventMinuteInt(tiempoMmss: string): number | null {
  const m = tiempoMmss.match(/^(\d{1,3}):(\d{2})$/);
  if (!m) return null;
  return Number(m[1]);
}

export interface EventEvaluation {
  classification: "verificado" | "candidato" | "resumen";
  timestamp_seconds: number | null;
  confidence: "high" | "medium" | "low";
  evidence: string;
}

/**
 * Evalúa un medio público filtrado contra UNA referencia concreta del índice.
 * NUNCA convierte el reloj del partido (tiempo_mmss) en tiempo de un resumen.
 */
export function evaluateMediaForEvent(
  media: DiscoveredMedia,
  item: WyscoutIndexItem,
  homeAliases: string[],
  awayAliases: string[],
): EventEvaluation | null {
  if (!media.ar_available) return null;
  const combined = media.title + " " + media.description + " " + (media.source_channel ?? "");
  if (isExcludedContent(combined).excluded) return null;

  const textFold = normalizeFold(media.title + " " + media.description);
  if (!media.is_known_match_summary && !matchesBothTeams(textFold, homeAliases, awayAliases)) {
    return null;
  }

  const matchYear = extractYearFromDate(item.fecha_local) ?? extractYearFromDate(item.fecha_proveedor);
  if (!media.is_known_match_summary && !isYearCompatible(media, matchYear)) {
    return null;
  }
  if (!isScoreAndCompetitionCompatible(media, item)) {
    return null;
  }

  const typeKws = eventTypeKeywords(item.tipo);
  const exec1 = executorSurname(item.ejecutante);
  const exec2 = executorSurname(item.ejecutante_complementario);
  const execs = [exec1, exec2].filter((x): x is string => Boolean(x));
  const minInt = eventMinuteInt(item.tiempo_mmss);
  const trusted = TRUSTED_CHANNEL_OR_DOMAIN_RE.test((media.source_channel ?? "") + " " + media.url);

  // 1) Coincidencia puntual: capítulo explícito con la acción exacta Y su tiempo en el video.
  //    Solo un recurso oficial del partido (match_resource) puede quedar "verificado" automáticamente;
  //    cualquier otro video entra como "candidato" con el segundo propuesto, para revisión del cuerpo técnico.
  const officialResource = media.source === "match_resource";
  if (media.chapters.length > 0) {
    for (const ch of media.chapters) {
      const chFold = normalizeFold(ch.label);
      const hasType = typeKws.some((k) => chFold.includes(k));
      const hasExec = execs.some((ex) => chFold.includes(ex));
      const hasMin = minInt !== null && new RegExp("\\b(" + minInt + "|" + (minInt + 1) + ")['’\\s]*(min|st|nd|')?\\b").test(chFold);
      if (hasType && (hasExec || hasMin)) {
        return {
          classification: officialResource ? "verificado" : "candidato",
          timestamp_seconds: ch.seconds,
          confidence: "high",
          evidence:
            "Capítulo explícito del video en " +
            formatSecondsClock(ch.seconds) +
            " («" +
            ch.label +
            "») coincidente con " +
            item.tipo +
            (hasExec ? " y ejecutante." : " y minuto.") +
            (officialResource ? "" : " Pendiente de revisión del cuerpo técnico."),
        };
      }
    }
  }

  const isShortDedicatedClip =
    media.duration_seconds !== null &&
    media.duration_seconds > 5 &&
    media.duration_seconds <= 115 &&
    !HIGHLIGHT_WORDS_RE.test(media.title);

  if (isShortDedicatedClip) {
    const titleFold = normalizeFold(media.title);
    const hasType = typeKws.some((k) => titleFold.includes(k));
    const hasExec = execs.some((ex) => titleFold.includes(ex));
    const hasMin = minInt !== null && new RegExp("\\b(" + minInt + "|" + (minInt + 1) + ")['’]?\\b").test(titleFold);
    if (hasType && hasExec && (hasMin || trusted)) {
      return {
        classification: officialResource ? "verificado" : "candidato",
        timestamp_seconds: 0,
        confidence: "high",
        evidence:
          "Clip específico (" +
          media.duration_seconds +
          "s) del partido con coincidencia de " +
          item.tipo +
          " y ejecutante en título.",
      };
    }
  }

  // 2) Candidato a revisar: SOLO si NO es un resumen general del partido y el TÍTULO apunta específicamente
  //    al ejecutante + tipo de acción o minuto de esa jugada (nunca coincidencia genérica de tipo sobre resúmenes).
  const isGeneralSummary = Boolean(media.is_known_match_summary) || HIGHLIGHT_WORDS_RE.test(media.title);
  if (!isGeneralSummary) {
    const titleFold = normalizeFold(media.title);
    const titleMentionsType = typeKws.some((k) => titleFold.includes(k));
    const titleMentionsExec = execs.some((ex) => titleFold.includes(ex));
    const titleMentionsMin =
      minInt !== null && new RegExp("\\b(" + minInt + "|" + (minInt + 1) + ")['’]?\\b").test(titleFold);
    if ((titleMentionsExec && titleMentionsType) || (titleMentionsExec && titleMentionsMin) || (titleMentionsType && titleMentionsMin)) {
      return {
        classification: "candidato",
        timestamp_seconds: null,
        confidence: trusted ? "medium" : "low",
        evidence:
          "Clip/video específico del partido" +
          (media.source_channel ? " (" + media.source_channel + ")" : "") +
          " cuyo título coincide con " +
          (titleMentionsExec ? "ejecutante y acción/minuto" : item.tipo + " y minuto") +
          ", sin timestamp puntual verificado.",
      };
    }
  }

  // 3) Resumen del partido: sin timestamp puntual asignado.
  if (media.is_known_match_summary || HIGHLIGHT_WORDS_RE.test(media.title) || trusted) {
    return {
      classification: "resumen",
      timestamp_seconds: null,
      confidence: media.is_known_match_summary || trusted ? "medium" : "low",
      evidence: media.is_known_match_summary
        ? "Resumen oficial/verificado del partido" +
          (media.source_channel ? " (" + media.source_channel + ")" : "") +
          "; no tiene tiempo asignado a " +
          item.tiempo_mmss +
          " (requiere revisión manual)."
        : "Resumen público del partido" +
          (media.source_channel ? " (" + media.source_channel + ")" : "") +
          "; sin marca de tiempo puntual para " +
          item.tiempo_mmss +
          ".",
    };
  }

  return null;
}

async function sbRest(path: string, init: RequestInit = {}): Promise<Response> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  if (!url || !key) throw new Error("Falta configuración de Supabase en el servidor.");
  return fetch(url + "/rest/v1/" + path, {
    ...init,
    cache: "no-store",
    headers: {
      ...sbHeaders(key),
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

function buildMatchQueries(
  partidoMarcador: string,
  itemsInMatch: WyscoutIndexItem[],
): {
  homeAliases: string[];
  awayAliases: string[];
  ytQueries: string[];
  webQuery: string;
  fullMatchQueries: string[];
} {
  const { home, away } = parseMatchTeams(partidoMarcador);
  const homeAliases = teamAliasesFor(home);
  const awayAliases = teamAliasesFor(away);
  const year =
    extractYearFromDate(itemsInMatch[0]?.fecha_local) ??
    extractYearFromDate(itemsInMatch[0]?.fecha_proveedor) ??
    "";

  const homeEs = homeAliases[1] ?? homeAliases[0] ?? home;
  const awayEs = awayAliases[1] ?? awayAliases[0] ?? away;

  const ytQueries = [
    (homeEs + " vs " + awayEs + " " + year + " resumen goles").trim(),
    (home + " vs " + away + " " + year + " highlights").trim(),
    (homeEs + " " + awayEs + " " + year + " partido completo").trim(),
  ];
  const fullMatchQueries = [(home + " vs " + away + " full match " + year).trim()];
  const webQuery =
    '"' +
    homeEs +
    '" "' +
    awayEs +
    '" ' +
    year +
    " resumen OR highlights site:youtube.com OR site:tycsports.com OR site:auf.org.uy OR site:cbf.com.br";

  return { homeAliases, awayAliases, ytQueries, webQuery, fullMatchQueries };
}

export async function runWyscoutVideoDiscovery(
  triggerSource: "manual" | "scheduled" | "initial" = "manual",
): Promise<{
  run: WyscoutDiscoveryRun;
  perMatchSummary: Record<
    string,
    {
      total: number;
      already_verified: number;
      verificado: number;
      candidato: number;
      resumen: number;
      sin_coincidencia: number;
      media_found: number;
    }
  >;
}> {
  const startedAt = new Date().toISOString();
  const [items, matchResources, existingCandidates] = await Promise.all([
    listWyscoutIndexSafe(),
    listWyscoutMatchResourcesSafe(),
    listWyscoutVideoCandidatesSafe(),
  ]);

  const errors: WyscoutDiscoveryError[] = [];
  if (!youtubeLive()) {
    errors.push({
      source: "youtube_api",
      code: "missing_api_key",
      message:
        "YOUTUBE_API_KEY no está configurada en el servidor; se ejecutó búsqueda con fuentes públicas sin API key y recursos verificados del partido.",
    });
  }

  const existingByPair = new Map<string, WyscoutVideoCandidate>();
  const existingByEvent = new Map<string, WyscoutVideoCandidate[]>();
  for (const c of existingCandidates) {
    existingByPair.set(c.event_id + "|" + c.canonical_url, c);
    const list = existingByEvent.get(c.event_id) ?? [];
    list.push(c);
    existingByEvent.set(c.event_id, list);
  }

  const alreadyVerifiedItems = items.filter((it) => {
    const hasLink = (it.enlaces_externos?.length ?? 0) > 0;
    const evCands = it.id ? existingByEvent.get(it.id) ?? [] : [];
    const hasConfirmed = evCands.some((c) => c.confirmed_by_user);
    return hasLink || hasConfirmed;
  });
  const alreadyVerifiedIds = new Set(alreadyVerifiedItems.map((i) => i.id).filter(Boolean));
  const pendingItems = items.filter((it) => it.id && !alreadyVerifiedIds.has(it.id));

  const createRunRes = await sbRest("sp_wyscout_video_discovery_runs", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      started_at: startedAt,
      trigger_source: triggerSource,
      status: "running",
      total_scope: pendingItems.length,
      already_verified_count: alreadyVerifiedItems.length,
    }),
  });
  const createdRuns = (await createRunRes.json()) as Array<{ id: string }>;
  const runId = Array.isArray(createdRuns) && createdRuns[0]?.id ? createdRuns[0].id : "";

  const itemsByMatch = new Map<string, WyscoutIndexItem[]>();
  for (const it of items) {
    const list = itemsByMatch.get(it.partido_marcador) ?? [];
    list.push(it);
    itemsByMatch.set(it.partido_marcador, list);
  }

  const resourcesByMatch = new Map<string, WyscoutMatchResource[]>();
  for (const r of matchResources) {
    const list = resourcesByMatch.get(r.partido) ?? [];
    list.push(r);
    resourcesByMatch.set(r.partido, list);
  }

  let verificadoCount = 0;
  let candidatoCount = 0;
  let resumenCount = 0;
  let sinCoincidenciaCount = 0;
  let autoLinkedCount = 0;
  let newCandidatesCount = 0;

  const perMatchSummary: Record<
    string,
    {
      total: number;
      already_verified: number;
      verificado: number;
      candidato: number;
      resumen: number;
      sin_coincidencia: number;
      media_found: number;
    }
  > = {};

  async function runInBatches<T>(tasks: Array<() => Promise<T>>, batchSize = 15): Promise<T[]> {
    const results: T[] = [];
    for (let i = 0; i < tasks.length; i += batchSize) {
      const slice = tasks.slice(i, i + batchSize);
      const chunk = await Promise.all(slice.map((fn) => fn()));
      results.push(...chunk);
    }
    return results;
  }

  const mediaByMatch = new Map<string, { homeAliases: string[]; awayAliases: string[]; mediaList: DiscoveredMedia[] }>();
  const webPublicState: WebPublicState = { unavailable: false, reason: null };
  // Sondeo único previo: si la búsqueda web complementaria está bloqueada o no responde, no se repite por partido.
  if (itemsByMatch.size > 0) {
    await searchDuckDuckGoPublic("football highlights", webPublicState);
  }

  await Promise.all(
    Array.from(itemsByMatch.entries()).map(async ([partido, matchItems]) => {
      const { homeAliases, awayAliases, ytQueries, webQuery, fullMatchQueries } = buildMatchQueries(partido, matchItems);
      const mediaByCanonical = new Map<string, DiscoveredMedia>();

      await Promise.all(
        (resourcesByMatch.get(partido) ?? []).map(async (res) => {
          const canonical = canonicalizeVideoUrl(res.url);
          if (!canonical) return;
          const ytId = extractYouTubeId(res.url);
          let title = res.label;
          let channel = res.fuente;
          let desc = "";
          let duration: number | null = null;
          let chapters: Array<{ seconds: number; label: string }> = [];
          let arAvailable = true;
          if (ytId) {
            const [oembed, watch] = await Promise.all([fetchYouTubeOEmbed(ytId), inspectYouTubeWatchPage(ytId)]);
            if (oembed?.title) title = oembed.title;
            if (oembed?.author_name && !channel) channel = oembed.author_name;
            if (watch) {
              arAvailable = watch.arAvailable;
              if (watch.description) {
                desc = watch.description;
                chapters = parseChaptersFromDescription(watch.description);
              }
              duration = watch.durationSeconds;
            }
          }
          mediaByCanonical.set(canonical, {
            url: ytId ? "https://www.youtube.com/watch?v=" + ytId : res.url,
            canonical_url: canonical,
            source: "match_resource",
            source_channel: channel,
            title,
            description: desc,
            published_at: null,
            duration_seconds: duration,
            ar_available: arAvailable,
            chapters,
            is_known_match_summary: true,
          });
        }),
      );

      const ytFromVerified = new Set<string>();
      for (const mit of matchItems) {
        for (const link of mit.enlaces_externos ?? []) {
          const ytId = extractYouTubeId(link.url);
          if (ytId && !mediaByCanonical.has("youtube:" + ytId)) ytFromVerified.add(ytId);
        }
      }
      await Promise.all(
        Array.from(ytFromVerified).map(async (ytId) => {
          const [oembed, watch] = await Promise.all([fetchYouTubeOEmbed(ytId), inspectYouTubeWatchPage(ytId)]);
          if (!oembed || (watch && !watch.arAvailable)) return;
          mediaByCanonical.set("youtube:" + ytId, {
            url: "https://www.youtube.com/watch?v=" + ytId,
            canonical_url: "youtube:" + ytId,
            source: "match_resource",
            source_channel: oembed.author_name || null,
            title: oembed.title,
            description: watch?.description ?? "",
            published_at: watch?.publishDate ?? null,
            duration_seconds: watch?.durationSeconds ?? null,
            ar_available: true,
            chapters: watch?.description ? parseChaptersFromDescription(watch.description) : [],
            is_known_match_summary: true,
          });
        }),
      );

      const [ytApiMedia, webMedia] = await Promise.all([
        youtubeLive()
          ? searchYouTubeApi(ytQueries, errors, partido)
          : Promise.resolve([] as DiscoveredMedia[]),
        searchDuckDuckGoPublic(webQuery, webPublicState),
      ]);
      const apiFailed =
        youtubeLive() && Boolean((ytApiMedia as DiscoveredMedia[] & { apiFailed?: boolean }).apiFailed);
      // La búsqueda pública de YouTube (HTML) se usa sin API key, o como respaldo si la API falló.
      const needYtPublic = !youtubeLive() || apiFailed;
      const ytPublicMedia = needYtPublic ? await searchYouTubePublicHtml(ytQueries, errors, partido) : [];
      // Respaldo adicional: consultas de partido completo, solo si YouTube público no devolvió nada útil.
      let ytFullMedia: DiscoveredMedia[] = [];
      if (needYtPublic && ytPublicMedia.length === 0 && fullMatchQueries.length > 0) {
        ytFullMedia = await searchYouTubePublicHtml(fullMatchQueries, errors, partido);
      }

      for (const m of [...ytApiMedia, ...ytPublicMedia, ...ytFullMedia, ...webMedia]) {
        if (!mediaByCanonical.has(m.canonical_url)) mediaByCanonical.set(m.canonical_url, m);
      }

      const toInspect = Array.from(mediaByCanonical.values())
        .filter((m) => m.source !== "match_resource" && m.source !== "youtube_api" && extractYouTubeId(m.url))
        .slice(0, 3);
      await Promise.all(
        toInspect.map(async (m) => {
          const ytId = extractYouTubeId(m.url);
          if (!ytId) return;
          const watch = await inspectYouTubeWatchPage(ytId);
          if (!watch) return;
          m.ar_available = watch.arAvailable;
          if (watch.description) {
            m.description = watch.description;
            m.chapters = parseChaptersFromDescription(watch.description);
          }
          if (watch.durationSeconds !== null) m.duration_seconds = watch.durationSeconds;
          if (watch.publishDate) m.published_at = watch.publishDate;
        }),
      );

      mediaByMatch.set(partido, {
        homeAliases,
        awayAliases,
        mediaList: Array.from(mediaByCanonical.values()),
      });
    }),
  );

  const nowIso = new Date().toISOString();
  const bulkInserts: Array<Record<string, unknown>> = [];
  const candidatePatches: Array<() => Promise<unknown>> = [];
  const indexPatches: Array<() => Promise<unknown>> = [];

  for (const [partido, matchItems] of itemsByMatch.entries()) {
    const matchData = mediaByMatch.get(partido);
    const homeAliases = matchData?.homeAliases ?? [];
    const awayAliases = matchData?.awayAliases ?? [];
    const matchMediaList = matchData?.mediaList ?? [];

    const matchStats = {
      total: matchItems.length,
      already_verified: 0,
      verificado: 0,
      candidato: 0,
      resumen: 0,
      sin_coincidencia: 0,
      media_found: matchMediaList.length,
    };

    for (const item of matchItems) {
      if (!item.id) continue;
      if (alreadyVerifiedIds.has(item.id)) {
        matchStats.already_verified++;
        if (item.discovery_status !== "verificado") {
          const itemId = item.id;
          indexPatches.push(() =>
            sbRest("sp_wyscout_index?id=eq." + encodeURIComponent(itemId), {
              method: "PATCH",
              body: JSON.stringify({ discovery_status: "verificado", discovery_last_checked_at: nowIso }),
            }),
          );
        }
        continue;
      }

      const eventEvaluations: Array<{ media: DiscoveredMedia; ev: EventEvaluation }> = [];
      for (const media of matchMediaList) {
        const ev = evaluateMediaForEvent(media, item, homeAliases, awayAliases);
        if (ev) eventEvaluations.push({ media, ev });
      }

      const rank: Record<EventEvaluation["classification"], number> = { verificado: 3, candidato: 2, resumen: 1 };
      eventEvaluations.sort((a, b) => rank[b.ev.classification] - rank[a.ev.classification]);
      const topEvaluations = eventEvaluations.slice(0, 4);

      for (const { media, ev } of topEvaluations) {
        const pairKey = item.id + "|" + media.canonical_url;
        const existing = existingByPair.get(pairKey);

        if (existing) {
          if (existing.rejected_by_user || existing.classification === "descartado") continue;
          if (existing.confirmed_by_user) continue;

          const isProtectedManualCandidate =
            existing.source === "manual" ||
            (existing.classification === "candidato" && existing.timestamp_seconds !== null);

          if (isProtectedManualCandidate) {
            const existingId = existing.id;
            candidatePatches.push(() =>
              sbRest("sp_wyscout_video_candidates?id=eq." + encodeURIComponent(existingId), {
                method: "PATCH",
                body: JSON.stringify({ last_checked_at: nowIso, updated_at: nowIso }),
              }),
            );
            continue;
          }

          const existingRank =
            existing.classification === "verificado" ||
            existing.classification === "candidato" ||
            existing.classification === "resumen"
              ? rank[existing.classification]
              : 0;
          const nextClass = rank[ev.classification] >= existingRank ? ev.classification : existing.classification;
          const nextUrl =
            nextClass === "verificado" && ev.timestamp_seconds !== null
              ? buildTimestampedUrl(media.url, ev.timestamp_seconds)
              : existing.url;

          const existingId = existing.id;
          candidatePatches.push(() =>
            sbRest("sp_wyscout_video_candidates?id=eq." + encodeURIComponent(existingId), {
              method: "PATCH",
              body: JSON.stringify({
                url: nextUrl,
                title: media.title || existing.title,
                source_channel: media.source_channel || existing.source_channel,
                classification: nextClass,
                timestamp_seconds: nextClass === "verificado" ? ev.timestamp_seconds : existing.timestamp_seconds,
                evidence: ev.evidence,
                confidence: ev.confidence,
                last_checked_at: nowIso,
                updated_at: nowIso,
              }),
            }),
          );
          continue;
        }

        const finalUrl =
          ev.classification === "verificado" && ev.timestamp_seconds !== null
            ? buildTimestampedUrl(media.url, ev.timestamp_seconds)
            : media.url;

        const rowPayload = {
          event_id: item.id,
          url: finalUrl,
          canonical_url: media.canonical_url,
          source: media.source,
          source_channel: media.source_channel,
          title: media.title || null,
          classification: ev.classification,
          timestamp_seconds: ev.timestamp_seconds,
          evidence: ev.evidence,
          confidence: ev.confidence,
          confirmed_by_user: false,
          rejected_by_user: false,
          last_checked_at: nowIso,
          updated_at: nowIso,
        };
        bulkInserts.push(rowPayload);
        newCandidatesCount++;

        const syntheticCand: WyscoutVideoCandidate = {
          id: "pending-" + pairKey,
          ...rowPayload,
        };
        existingByPair.set(pairKey, syntheticCand);
        const list = existingByEvent.get(item.id) ?? [];
        list.push(syntheticCand);
        existingByEvent.set(item.id, list);

        if (ev.classification === "verificado" && ev.timestamp_seconds !== null) {
          const currentLinks = normalizeExternalLinks(item.enlaces_externos);
          if (!currentLinks.some((l) => l.url === finalUrl)) {
            const label =
              "Ver jugada · " + (media.source_channel || "Video") + " " + formatSecondsClock(ev.timestamp_seconds);
            const updatedLinks: WyscoutExternalLink[] = [...currentLinks, { label, url: finalUrl }];
            item.enlaces_externos = updatedLinks;
            autoLinkedCount++;
          }
        }
      }

      const allForEvent = (existingByEvent.get(item.id) ?? []).filter(
        (c) => !c.rejected_by_user && c.classification !== "descartado",
      );

      let finalStatus: WyscoutDiscoveryStatus = "sin_coincidencia";
      let note = "Evaluado sin coincidencia pública verificable.";
      if ((item.enlaces_externos?.length ?? 0) > 0 || allForEvent.some((c) => c.classification === "verificado")) {
        finalStatus = "verificado";
        note = "Video puntual verificado.";
        verificadoCount++;
        matchStats.verificado++;
      } else if (allForEvent.some((c) => c.classification === "candidato")) {
        finalStatus = "candidato";
        const firstCand = allForEvent.find((c) => c.classification === "candidato");
        note = firstCand?.evidence.slice(0, 180) ?? "Candidato a revisar.";
        candidatoCount++;
        matchStats.candidato++;
      } else if (allForEvent.some((c) => c.classification === "resumen")) {
        finalStatus = "resumen";
        note = "Resumen del partido disponible sin timestamp puntual para esta acción.";
        resumenCount++;
        matchStats.resumen++;
      } else {
        sinCoincidenciaCount++;
        matchStats.sin_coincidencia++;
      }

      const itemId = item.id;
      const itemLinks = item.enlaces_externos;
      indexPatches.push(() =>
        sbRest("sp_wyscout_index?id=eq." + encodeURIComponent(itemId), {
          method: "PATCH",
          body: JSON.stringify({
            discovery_status: finalStatus,
            discovery_last_checked_at: nowIso,
            discovery_note: note,
            ...(finalStatus === "verificado" && itemLinks ? { enlaces_externos: itemLinks } : {}),
          }),
        }),
      );
    }

    perMatchSummary[partido] = matchStats;
  }

  if (bulkInserts.length > 0) {
    for (let i = 0; i < bulkInserts.length; i += 80) {
      const chunk = bulkInserts.slice(i, i + 80);
      await sbRest("sp_wyscout_video_candidates?on_conflict=event_id,canonical_url", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates" },
        body: JSON.stringify(chunk),
      });
    }
  }
  await runInBatches(candidatePatches, 15);
  await runInBatches(indexPatches, 15);

  const allCandidatesAfter = await listWyscoutVideoCandidatesSafe();
  const descartadoCount = allCandidatesAfter.filter((c) => c.rejected_by_user || c.classification === "descartado").length;

  const finishedAt = new Date().toISOString();
  const finalRunStatus: WyscoutDiscoveryRun["status"] = errors.length > 0 ? "completed_with_errors" : "completed";

  const finalRunPayload = {
    finished_at: finishedAt,
    status: finalRunStatus,
    total_scope: pendingItems.length,
    already_verified_count: alreadyVerifiedItems.length,
    verificado_count: verificadoCount,
    candidato_count: candidatoCount,
    resumen_count: resumenCount,
    sin_coincidencia_count: sinCoincidenciaCount,
    descartado_count: descartadoCount,
    auto_linked_count: autoLinkedCount,
    new_candidates_count: newCandidatesCount,
    errors,
    summary: { perMatch: perMatchSummary },
  };

  if (runId) {
    await sbRest("sp_wyscout_video_discovery_runs?id=eq." + encodeURIComponent(runId), {
      method: "PATCH",
      body: JSON.stringify(finalRunPayload),
    });
  }

  const run: WyscoutDiscoveryRun = {
    id: runId,
    started_at: startedAt,
    trigger_source: triggerSource,
    ...finalRunPayload,
  };

  return { run, perMatchSummary };
}

export async function reviewWyscoutVideoCandidate(input: {
  action: "confirm" | "reject";
  eventId: string;
  candidateId?: string;
  url?: string;
  label?: string;
  timestampSeconds?: number | string | null;
}): Promise<{ ok: true; status: WyscoutDiscoveryStatus; link?: WyscoutExternalLink }> {
  const nowIso = new Date().toISOString();

  const evRes = await sbRest(
    "sp_wyscout_index?id=eq." + encodeURIComponent(input.eventId) + "&select=id,enlaces_externos,discovery_status",
  );
  const evRows = (await evRes.json()) as Array<{
    id: string;
    enlaces_externos?: unknown;
    discovery_status?: string | null;
  }>;
  const evRow = Array.isArray(evRows) ? evRows[0] : null;
  if (!evRow) throw new Error("Referencia no encontrada.");

  if (input.action === "reject") {
    if (!input.candidateId) throw new Error("Falta candidateId para descartar.");
    await sbRest(
      "sp_wyscout_video_candidates?id=eq." +
        encodeURIComponent(input.candidateId) +
        "&event_id=eq." +
        encodeURIComponent(input.eventId),
      {
        method: "PATCH",
        body: JSON.stringify({
          rejected_by_user: true,
          confirmed_by_user: false,
          classification: "descartado",
          updated_at: nowIso,
        }),
      },
    );

    const existingLinks = normalizeExternalLinks(evRow.enlaces_externos);
    const remRes = await sbRest(
      "sp_wyscout_video_candidates?event_id=eq." +
        encodeURIComponent(input.eventId) +
        "&select=classification,rejected_by_user",
    );
    const remRows = (await remRes.json()) as Array<{
      classification: WyscoutCandidateClassification;
      rejected_by_user: boolean;
    }>;
    const active = (Array.isArray(remRows) ? remRows : []).filter(
      (r) => !r.rejected_by_user && r.classification !== "descartado",
    );

    let nextStatus: WyscoutDiscoveryStatus = "sin_coincidencia";
    if (existingLinks.length > 0 || active.some((r) => r.classification === "verificado")) nextStatus = "verificado";
    else if (active.some((r) => r.classification === "candidato")) nextStatus = "candidato";
    else if (active.some((r) => r.classification === "resumen")) nextStatus = "resumen";

    await sbRest("sp_wyscout_index?id=eq." + encodeURIComponent(input.eventId), {
      method: "PATCH",
      body: JSON.stringify({
        discovery_status: nextStatus,
        discovery_last_checked_at: nowIso,
      }),
    });
    return { ok: true, status: nextStatus };
  }

  let baseUrl = input.url?.trim() ?? "";
  let channel = "Video";
  let existingCand: WyscoutVideoCandidate | null = null;

  if (input.candidateId) {
    const cRes = await sbRest(
      "sp_wyscout_video_candidates?id=eq." +
        encodeURIComponent(input.candidateId) +
        "&event_id=eq." +
        encodeURIComponent(input.eventId) +
        "&select=*",
    );
    const cRows = (await cRes.json()) as WyscoutVideoCandidate[];
    existingCand = Array.isArray(cRows) && cRows[0] ? cRows[0] : null;
    if (!existingCand) throw new Error("Candidato no encontrado.");
    baseUrl = baseUrl || existingCand.url;
    channel = existingCand.source_channel || channel;
  }

  const canonical = canonicalizeVideoUrl(baseUrl);
  if (!canonical) throw new Error("URL inválida (debe iniciar con https://).");

  const parsedTs =
    input.timestampSeconds !== undefined &&
    input.timestampSeconds !== null &&
    String(input.timestampSeconds).trim() !== ""
      ? parseTimeInputToSeconds(input.timestampSeconds)
      : existingCand?.timestamp_seconds ?? null;

  const finalUrl = buildTimestampedUrl(baseUrl, parsedTs);
  const label =
    input.label?.trim() ||
    "Ver jugada · " + channel + (parsedTs !== null ? " " + formatSecondsClock(parsedTs) : "");

  if (existingCand) {
    await sbRest("sp_wyscout_video_candidates?id=eq." + encodeURIComponent(existingCand.id), {
      method: "PATCH",
      body: JSON.stringify({
        url: finalUrl,
        classification: "verificado",
        timestamp_seconds: parsedTs,
        confirmed_by_user: true,
        rejected_by_user: false,
        confidence: "high",
        last_checked_at: nowIso,
        updated_at: nowIso,
      }),
    });
  } else {
    await sbRest("sp_wyscout_video_candidates?on_conflict=event_id,canonical_url", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        event_id: input.eventId,
        url: finalUrl,
        canonical_url: canonical,
        source: "manual",
        source_channel: channel,
        title: label,
        classification: "verificado",
        timestamp_seconds: parsedTs,
        evidence: "Confirmado manualmente desde Pelota Parada > Rivales.",
        confidence: "high",
        confirmed_by_user: true,
        rejected_by_user: false,
        last_checked_at: nowIso,
        updated_at: nowIso,
      }),
    });
  }

  const existingLinks = normalizeExternalLinks(evRow.enlaces_externos);
  const nextLinks = existingLinks.some((l) => l.url === finalUrl)
    ? existingLinks
    : [...existingLinks, { label, url: finalUrl }];

  await sbRest("sp_wyscout_index?id=eq." + encodeURIComponent(input.eventId), {
    method: "PATCH",
    body: JSON.stringify({
      enlaces_externos: nextLinks,
      discovery_status: "verificado",
      discovery_last_checked_at: nowIso,
      discovery_note: "Confirmado por el cuerpo técnico.",
    }),
  });

  return { ok: true, status: "verificado", link: { label, url: finalUrl } };
}
