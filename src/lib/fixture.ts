import raw from "@/data/fixture.json";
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

export const players: Player[] = fixture.players;
export const matches: Match[] = fixture.matches;
export const events: EventClip[] = fixture.events;
export const metrics: Metric[] = fixture.metrics;
export const environment: EnvironmentSignal[] = fixture.environment;
export const workload: WorkloadPoint[] = fixture.workload;

export function playerById(id: string): Player | undefined {
  return players.find((p) => p.id === id);
}

export function matchById(id: string): Match | undefined {
  return matches.find((m) => m.id === id);
}

export function eventById(id: string): EventClip | undefined {
  return events.find((e) => e.id === id);
}

export function eventsForMatch(matchId: string): EventClip[] {
  return events
    .filter((e) => e.matchId === matchId)
    .sort((a, b) => a.matchClockSeconds - b.matchClockSeconds);
}

export function defaultEvent(): EventClip {
  return events.find((e) => e.id === "e-4-05") ?? events[0];
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}
