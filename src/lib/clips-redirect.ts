import type { ActionKey } from "@/lib/types";

/* La Biblioteca de clips (/clips y /) pertenece al módulo Arqueros y solo muestra clips de arqueros.
   Enlaces viejos que pedían pelota parada (category=pelota_parada, solo jugadas de pelota parada,
   o la entidad de equipo de pelota parada de Argentina) se mandan al módulo Pelota parada. */
const ARQUERO_ACTIONS = new Set<string>([
  "atajada_primer_palo",
  "atajada_mano_cambiada",
  "atajada_mano_a_mano",
  "salida_pies",
  "salida_aerea",
  "distribucion_presion",
  "penal",
  "gol_recibido",
] satisfies ActionKey[]);

const SET_PIECE_TEAM_ID = "team-arg-pelota-parada";

type SP = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export function shouldRedirectToSetPieces(sp: SP): boolean {
  if (first(sp.category) === "pelota_parada") return true;
  const actions = (first(sp.actions) ?? "").split(",").filter(Boolean);
  if (actions.length && !actions.some((a) => ARQUERO_ACTIONS.has(a))) return true;
  const players = (first(sp.players) ?? "").split(",").filter(Boolean);
  if (players.length && players.every((p) => p === SET_PIECE_TEAM_ID)) return true;
  return false;
}
