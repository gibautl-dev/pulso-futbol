import type { EventClip, Match, Player } from "@/lib/types";
import { DIBU_ID, REAL_COUNTS, REAL_MATCH_ID, REAL_NOTICE, realEvents, realMatch, realPlayer } from "./real-brentford-chelsea";
import {
  ARG_BENIN_DIBU_COUNTS,
  ARG_BENIN_MATCH_ID,
  ARG_BENIN_NOTICE,
  ARG_BENIN_SET_PIECE_COUNTS,
  ARG_SET_PIECE_ID,
  argBeninEvents,
  argBeninMatch,
  argSetPieceEntity,
} from "./real-arg-benin";

export type RealCount = { key: string; label: string; hint: string; eventIds: readonly string[] };

export type RealMatchBlock = {
  match: Match;
  events: EventClip[];
  /** Título corto para chips y filtros. */
  short: string;
  heading: string;
  subheading: string;
  notice: string;
};

export const REAL_BLOCKS: RealMatchBlock[] = [
  {
    match: argBeninMatch,
    events: argBeninEvents,
    short: "Argentina 3-0 Benín",
    heading: "Argentina 3-0 Benín (6 oct 2026)",
    subheading: "Amistoso internacional · Dibu Martínez (#23) + pelota parada a favor · 9 clips verificados en imagen",
    notice: ARG_BENIN_NOTICE,
  },
  {
    match: realMatch,
    events: realEvents,
    short: "Brentford 3-0 Chelsea",
    heading: "Brentford 3-0 Chelsea (18 sep 2026)",
    subheading: "Premier League Fecha 5 · Dibu Martínez en Chelsea · 9 clips verificados en imagen",
    notice: REAL_NOTICE,
  },
];

export const REAL_PLAYERS: Player[] = [realPlayer, argSetPieceEntity];

export type RealProfile = {
  headline: string;
  sub: string;
  blocks: { matchId: string; title: string; notice: string; counts: readonly RealCount[] }[];
};

export const REAL_PROFILES: Record<string, RealProfile> = {
  [DIBU_ID]: {
    headline: "Emiliano “Dibu” Martínez · partidos reales analizados",
    sub: "2 partidos reales · Chelsea FC (#1) y Selección Argentina (#23) · conteos por partido, sin promedios",
    blocks: [
      {
        matchId: ARG_BENIN_MATCH_ID,
        title: "Argentina 3-0 Benín · 6 oct 2026 · amistoso · titular según la formación en pantalla",
        notice: ARG_BENIN_NOTICE,
        counts: ARG_BENIN_DIBU_COUNTS,
      },
      {
        matchId: REAL_MATCH_ID,
        title: "Brentford 3-0 Chelsea · 18 sep 2026 · Premier League Fecha 5 · 90 minutos",
        notice: REAL_NOTICE,
        counts: REAL_COUNTS,
      },
    ],
  },
  [ARG_SET_PIECE_ID]: {
    headline: "Argentina · pelota parada a favor",
    sub: "Entidad de equipo, no un jugador · ejecutantes identificados en cada clip (Messi #10, #8)",
    blocks: [
      {
        matchId: ARG_BENIN_MATCH_ID,
        title: "Argentina 3-0 Benín · 6 oct 2026 · amistoso internacional",
        notice: ARG_BENIN_NOTICE,
        counts: ARG_BENIN_SET_PIECE_COUNTS,
      },
    ],
  },
};

export function realBlockForMatch(matchId: string): RealMatchBlock | undefined {
  return REAL_BLOCKS.find((b) => b.match.id === matchId);
}
