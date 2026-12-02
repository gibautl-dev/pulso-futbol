import raw from "@/data/fixture.json";
import { REAL_BLOCKS, REAL_PLAYERS } from "@/data/real-matches";
import type {
  EnvironmentSignal,
  EventClip,
  Fixture,
  Match,
  Metric,
  Player,
  WorkloadPoint,
} from "./types";

export const fixture = raw as Fixture;

export const players: Player[] = [...fixture.players, ...REAL_PLAYERS];
export const matches: Match[] = [...fixture.matches, ...REAL_BLOCKS.map((b) => b.match)];
export const events: EventClip[] = [...REAL_BLOCKS.flatMap((b) => b.events), ...fixture.events];
export const metrics: Metric[] = fixture.metrics;
export const environment: EnvironmentSignal[] = fixture.environment;
export const workload: WorkloadPoint[] = fixture.workload;

export function playerById(id: string): Player | undefined {
  return players.find((p) => p.id === id);
}

export function matchById(id: string): Match | undefined {
  return matches.find((m) => m.id === id);
}

// Ids anteriores de clips recategorizados; /player?id=... sigue resolviendo al evento actual.
export const EVENT_ID_ALIASES: Record<string, string> = {
  "ab-07-h2-tiro-libre-gol-3-0-70": "ab-07-h2-penal-gol-3-0-70",
  "ab-08-h2-tiro-libre-gol-3-0-repeticion": "ab-08-h2-penal-gol-3-0-repeticion",
};

export function eventById(id: string): EventClip | undefined {
  const resolved = EVENT_ID_ALIASES[id] ?? id;
  return events.find((e) => e.id === resolved);
}

export function eventsForMatch(matchId: string): EventClip[] {
  return events
    .filter((e) => e.matchId === matchId)
    .sort((a, b) => a.matchClockSeconds - b.matchClockSeconds);
}

export function isRealEvent(event: EventClip): boolean {
  return event.source === "real" || matchById(event.matchId)?.source === "real";
}

export function isRealPlayer(player: Player | undefined): boolean {
  return player?.source === "real";
}

export function isRealMatch(match: Match | undefined): boolean {
  return match?.source === "real";
}

export function clipSrc(event: EventClip): string {
  return event.clipPath ?? matchById(event.matchId)?.videoPath ?? "";
}

export function seekSeconds(event: EventClip): number {
  return event.actionOffsetSeconds ?? event.videoSeekSeconds;
}

export function originalTimecode(event: EventClip): string | null {
  if (!event.sourceVideoTimecode) return null;
  return `${event.period} ${event.sourceVideoTimecode}`;
}

export function defaultEvent(): EventClip {
  return events.find((e) => e.id === "clip-03-h1-atajada-yarmoliuk-36") ?? events[0];
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}
