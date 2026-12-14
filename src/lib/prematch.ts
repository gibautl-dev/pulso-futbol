import { RIVALS, SAMPLE_LABEL, type Rival } from "@/data/sample-extra";
import { ACTION_LABEL } from "@/lib/catalog";
import { events, isRealEvent, playerById } from "@/lib/fixture";
import type { ActionKey, EventClip } from "@/lib/types";

export type PrematchReport = {
  rival: Rival;
  keepers: { name: string; line: string }[];
  realNote: string;
  offensive: { label: string; value: number }[];
  defensive: { label: string; value: number }[];
  alerts: Rival["alerts"];
  clips: EventClip[];
  plainText: string;
};

const sample = events.filter((e) => !isRealEvent(e));
const real = events.filter(isRealEvent);

function count(list: EventClip[], pred: (e: EventClip) => boolean): number {
  return list.filter(pred).length;
}

function keeperLine(playerId: string): { name: string; line: string } | null {
  const player = playerById(playerId);
  if (!player) return null;
  const evs = sample.filter((e) => e.playerId === playerId);
  const atajadas = count(evs, (e) => e.action.startsWith("atajada"));
  const salidas = count(evs, (e) => e.action === "salida_aerea");
  const pies = count(evs, (e) => e.action === "distribucion_presion");
  const penales = count(evs, (e) => e.action === "penal");
  return {
    name: player.displayName,
    line: `${atajadas} remates/duelos, ${salidas} centros aéreos, ${pies} acciones de juego con los pies, ${penales} penales · ${player.minutesLast6} min jugados en los 6 partidos de la muestra.`,
  };
}

const OFFENSE: { label: string; action: ActionKey }[] = [
  { label: "ABP ofensivo · córner cerrado", action: "corner_favor_cerrado" },
  { label: "ABP ofensivo · córner abierto", action: "corner_favor_abierto" },
  { label: "ABP ofensivo · córner corto", action: "corner_favor_corto" },
  { label: "ABP ofensivo · córner primer palo", action: "corner_favor_primer_palo" },
  { label: "ABP ofensivo · córner segundo palo", action: "corner_favor_segundo_palo" },
];

const DEFENSE: { label: string; action: ActionKey }[] = [
  { label: "ABP defensivo · córner cerrado", action: "corner_contra_cerrado" },
  { label: "ABP defensivo · córner abierto", action: "corner_contra_abierto" },
  { label: "ABP defensivo · córner corto", action: "corner_contra_corto" },
  { label: "ABP defensivo · córner primer palo", action: "corner_contra_primer_palo" },
  { label: "ABP defensivo · córner segundo palo", action: "corner_contra_segundo_palo" },
  { label: "Defensa del espacio / marca", action: "marca_zona" },
];

export function isPrematchQuery(q: string): boolean {
  return /informe|pre-?partido|prepartido/i.test(q);
}

export function buildPrematchReport(rivalId?: string): PrematchReport {
  const rival = RIVALS.find((r) => r.id === rivalId) ?? RIVALS[0];
  const keepers = ["gk-1", "gk-12"].map(keeperLine).filter((x): x is { name: string; line: string } => Boolean(x));
  const realNote = `Bloque real (aparte): Brentford 3-0 Chelsea (18 sep 2026) y Argentina 3-0 Benín (6 oct 2026) · ${real.length} clips verificados. No se mezclan con las cifras de muestra.`;
  const offensive = OFFENSE.map((row) => ({ label: row.label, value: count(sample, (e) => e.action === row.action) }));
  const defensive = [
    ...DEFENSE.map((row) => ({ label: row.label, value: count(sample, (e) => e.action === row.action) })),
    ...rival.setPieceShotsConceded,
  ];
  const picked = new Map<string, EventClip>();
  for (const action of rival.keyActions) {
    const hit = sample.find((e) => e.action === action && !picked.has(e.id));
    if (hit) picked.set(hit.id, hit);
  }
  for (const ev of sample) {
    if (picked.size >= 8) break;
    if (rival.keyActions.includes(ev.action) && !picked.has(ev.id)) picked.set(ev.id, ev);
  }
  const clips = [...picked.values()];

  const lines = [
    `Pre-partido rival · ${rival.name}`,
    SAMPLE_LABEL,
    "Corto, conciso y claro · sugerencias: el criterio y la decisión final son del cuerpo técnico.",
    "",
    "Arqueros (para el E.A.)",
    ...keepers.map((k) => `· ${k.name}: ${k.line}`),
    realNote,
    "",
    "ABP ofensivo (muestra)",
    ...offensive.map((r) => `· ${r.label}: ${r.value}`),
    "",
    "ABP defensivo (muestra)",
    ...defensive.map((r) => `· ${r.label}: ${r.value}`),
    "",
    `Análisis del rival · alertas · ${rival.name}`,
    ...rival.alerts.map((a) => `· [${a.level}] ${a.text}`),
    "",
    "Clips clave",
    ...clips.map((c) => {
      const player = playerById(c.playerId)?.displayName ?? c.playerId;
      return `· ${c.matchClock} · ${c.title} · ${player} · ${ACTION_LABEL[c.action]} · /player?id=${c.id}`;
    }),
  ];

  return { rival, keepers, realNote, offensive, defensive, alerts: rival.alerts, clips, plainText: lines.join("\n") };
}
