"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ACTION_LABEL, ACTION_SHORT, FILTER_GROUPS } from "@/lib/catalog";
import { DIBU_ID } from "@/data/real-brentford-chelsea";
import { REAL_BLOCKS } from "@/data/real-matches";
import { matchAccent, splitMatchLabel } from "@/lib/matchAccent";
import {
  GOAL_CELLS,
  SAMPLE_LABEL,
  actionsForDropZone,
  dropZoneCounts,
  dropZoneForAction,
  FK_CELLS,
  fkCellForSampleEvent,
  goalCellForSampleEvent,
  realPenaltyCounts,
  sampleFreeKickCounts,
  samplePenaltyCounts,
  type FkCell,
  type DropZone,
  type GoalCell,
} from "@/data/sample-extra";
import { events, isRealEvent, matchById, originalTimecode, playerById } from "@/lib/fixture";
import type { ActionKey, Category, EventClip } from "@/lib/types";
import { IconPlay, IconSearch } from "./Icons";
import { PitchThumb } from "./PitchThumb";
import { DropZoneMap, FreeKickMap, GoalMap } from "./SetPieceViz";

function asList(value: string | null): string[] {
  return value ? value.split(",").filter(Boolean) : [];
}

/* Atajos de un clic por flujo del entrenador de arqueros. Solo agrupan clips existentes
   usando los mismos parámetros de la URL que los filtros de la biblioteca. */
type ShortcutId = "todos" | "reales" | "atajadas" | "abp_def" | "penales_tl" | "salidas_pies";
const SHORTCUTS: { id: ShortcutId; label: string; actions: ActionKey[] }[] = [
  { id: "todos", label: "Todos", actions: [] },
  { id: "reales", label: "Solo partidos reales", actions: [] },
  {
    id: "atajadas",
    label: "Atajadas y duelos",
    actions: ["atajada_primer_palo", "atajada_mano_cambiada", "atajada_mano_a_mano", "gol_recibido"],
  },
  {
    id: "abp_def",
    label: "ABP defensivo",
    actions: [
      "corner_contra_cerrado",
      "corner_contra_abierto",
      "corner_contra_corto",
      "corner_contra_primer_palo",
      "corner_contra_segundo_palo",
      "marca_zona",
    ],
  },
  { id: "penales_tl", label: "Penales y tiros libres", actions: ["penal", "tiro_libre_frontal", "tiro_libre_lateral"] },
  { id: "salidas_pies", label: "Salidas y juego con los pies", actions: ["salida_aerea", "salida_pies", "distribucion_presion"] },
];
function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

const DROP_ZONE_LABEL: Record<DropZone, string> = {
  primer_palo: "Zona · primer palo",
  area_chica: "Zona · área chica",
  punto_penal: "Zona · punto penal",
  segundo_palo: "Zona · segundo palo",
  borde_area: "Zona · borde del área",
  corto: "Zona · jugada corta",
};

export function ClipsBoard() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [qDraft, setQDraft] = useState(params.get("q") ?? "");
  const [goalCell, setGoalCell] = useState<GoalCell | null>(null);
  const [fkCell, setFkCell] = useState<FkCell | null>(null);

  const category = (params.get("category") as Category | "all" | null) ?? "all";
  const selected = asList(params.get("actions")) as ActionKey[];
  const players = asList(params.get("players"));
  const matchFilter = params.get("match");
  const q = params.get("q") ?? "";
  const sourceReal = params.get("fuente") === "real";

  function setParams(next: Record<string, string | null>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (!v) sp.delete(k);
      else sp.set(k, v);
    }
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function toggleAction(action: ActionKey) {
    const set = new Set(selected);
    if (set.has(action)) set.delete(action);
    else set.add(action);
    setParams({ actions: [...set].join(",") || null });
  }

  function setCategory(next: Category | "all") {
    setParams({ category: next === "all" ? null : next, actions: null });
  }

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return events.filter((e) => {
      if (category !== "all" && e.category !== category) return false;
      if (selected.length && !selected.includes(e.action)) return false;
      if (players.length && !players.includes(e.playerId)) return false;
      if (matchFilter && e.matchId !== matchFilter) return false;
      if (sourceReal && !isRealEvent(e)) return false;
      if (query) {
        const player = playerById(e.playerId);
        const match = matchById(e.matchId);
        const hay = [
          e.title,
          e.detail,
          e.tags.join(" "),
          ACTION_LABEL[e.action],
          ACTION_SHORT[e.action],
          player?.displayName,
          match?.label,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [category, selected, players, q, matchFilter, sourceReal]);

  const sampleEvents = events.filter((e) => !isRealEvent(e));
  const zoneCounts = dropZoneCounts(sampleEvents);
  const penaltyCounts = samplePenaltyCounts(sampleEvents);
  const realPenCounts = realPenaltyCounts(events.filter(isRealEvent));
  const realPenaltyClips = events.filter((e) => isRealEvent(e) && e.action === "penal" && !e.tags.includes("repeticion"));
  const fkCounts = sampleFreeKickCounts(sampleEvents);
  const activeZone: DropZone | null = (() => {
    if (!selected.length) return null;
    const zones = new Set(selected.map(dropZoneForAction).filter((z): z is DropZone => Boolean(z)));
    return zones.size === 1 ? [...zones][0] : null;
  })();

  function selectZone(zone: DropZone | null) {
    setGoalCell(null);
    setFkCell(null);
    if (!zone) {
      setParams({ actions: null });
      return;
    }
    if (activeZone === zone) {
      setParams({ actions: null });
      return;
    }
    setParams({ category: "pelota_parada", actions: actionsForDropZone(zone).join(","), players: null });
  }

  function selectGoal(cell: GoalCell | null) {
    const next = cell === goalCell ? null : cell;
    setGoalCell(next);
    setFkCell(null);
    setParams({ category: "arqueros", actions: next ? "penal" : null, players: null });
  }

  function selectFk(cell: FkCell | null) {
    const next = cell === fkCell ? null : cell;
    setFkCell(next);
    setGoalCell(null);
    setParams({ category: "pelota_parada", actions: next ? "tiro_libre_frontal" : null, players: null });
  }

  // Base de conteo de los atajos: respeta jugador, partido y búsqueda activos.
  const shortcutBase = events.filter((e) => {
    if (players.length && !players.includes(e.playerId)) return false;
    if (matchFilter && e.matchId !== matchFilter) return false;
    const query = q.trim().toLowerCase();
    if (query) {
      const player = playerById(e.playerId);
      const match = matchById(e.matchId);
      const hay = [e.title, e.detail, e.tags.join(" "), ACTION_LABEL[e.action], ACTION_SHORT[e.action], player?.displayName, match?.label]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
  function shortcutCount(sc: (typeof SHORTCUTS)[number]) {
    if (sc.id === "todos") return shortcutBase.length;
    if (sc.id === "reales") return shortcutBase.filter(isRealEvent).length;
    return shortcutBase.filter((e) => sc.actions.includes(e.action)).length;
  }
  function shortcutActive(id: ShortcutId) {
    if (goalCell || fkCell) return false;
    const sc = SHORTCUTS.find((x) => x.id === id)!;
    if (id === "todos") return category === "all" && !selected.length && !sourceReal;
    if (id === "reales") return sourceReal && category === "all" && !selected.length;
    return !sourceReal && sameSet(selected, sc.actions);
  }
  function applyShortcut(id: ShortcutId) {
    setGoalCell(null);
    setFkCell(null);
    const sc = SHORTCUTS.find((x) => x.id === id)!;
    if (id === "todos") {
      setParams({ category: null, actions: null, fuente: null });
      return;
    }
    if (id === "reales") {
      setParams({ category: null, actions: null, fuente: sourceReal && shortcutActive("reales") ? null : "real" });
      return;
    }
    setParams({ category: null, actions: shortcutActive(id) ? null : sc.actions.join(","), fuente: null });
  }

  const shortcuts = (
    <div className="card p-3 flex flex-col gap-2" data-testid="clips-shortcuts">
      <div className="flex items-center gap-2 flex-wrap">
        <b className="text-[12.5px]">Atajos del entrenador de arqueros</b>
        <span className="text-[10.5px] text-[#8A8A98]">Un clic para saltar a cada flujo · usa los mismos filtros de la biblioteca</span>
      </div>
      <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Atajos por flujo">
        {SHORTCUTS.map((sc) => {
          const on = shortcutActive(sc.id);
          return (
            <button
              key={sc.id}
              type="button"
              className={"chip" + (on ? " on" : "")}
              aria-pressed={on}
              data-shortcut={sc.id}
              onClick={() => applyShortcut(sc.id)}
            >
              {sc.label} · {shortcutCount(sc)}
            </button>
          );
        })}
      </div>
    </div>
  );

  const maps = (
      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
            <h4 className="text-[13px] font-bold">Zonas de caída · ABP</h4>
            <span className="st lav">{SAMPLE_LABEL}</span>
          </div>
          <DropZoneMap counts={zoneCounts} active={activeZone} onSelect={selectZone} />
          <p className="text-[10.5px] text-[#8A8A98] mt-2">Clic en una zona para filtrar las acciones de muestra. Los clips reales no tienen zona etiquetada.</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
            <h4 className="text-[13px] font-bold">¿Dónde patearon los penales?</h4>
            <span className="st lav">Muestra · ilustrativo</span>
          </div>
          <GoalMap counts={penaltyCounts} active={goalCell} onSelect={selectGoal} realCounts={realPenCounts} />
          <p className="text-[10.5px] text-[#8A8A98] mt-2">
            {goalCell
              ? `${GOAL_CELLS.find((c) => c.id === goalCell)?.label}: ${penaltyCounts[goalCell] ?? 0} remates de muestra.`
              : "Tres penales de muestra anotados a partir del detalle escrito (lavanda). Clic en una zona para filtrar."}
          </p>
          <div data-match="arg" className="mt-2 rounded-[9px] border border-[var(--ma-line)] bg-[var(--ma-soft)] px-2.5 py-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="match-tag">Real · Argentina–Benín</span>
              <span className="text-[11px] font-semibold text-[#EDEDF2]">Penal de Messi (70:21)</span>
            </div>
            <p className="text-[10.5px] text-[#C4C4CF] mt-1 leading-snug">
              {Object.keys(realPenCounts).length
                ? "Zona etiquetada a mano por Pulso Fútbol desde el video."
                : "Sin zona etiquetada: en las tomas disponibles no queda inequívoco hacia qué lado fue la pelota, y no se adivina."}{" "}
              {realPenaltyClips[0] ? (
                <Link href={`/player?id=${realPenaltyClips[0].id}`} className="underline text-[var(--ma)]">
                  Ver el clip →
                </Link>
              ) : null}
            </p>
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
            <h4 className="text-[13px] font-bold">¿Adónde van las faltas directas?</h4>
            <span className="st lav">Muestra · ilustrativo</span>
          </div>
          <FreeKickMap counts={fkCounts} active={fkCell} onSelect={selectFk} />
          <p className="text-[10.5px] text-[#8A8A98] mt-2">
            {fkCell
              ? `${FK_CELLS.find((c) => c.id === fkCell)?.label}: ${fkCounts[fkCell] ?? 0} tiro(s) libre(s) de muestra.`
              : "Dos tiros libres frontales de muestra (ilustrativo, no real). Los tiros libres reales de Messi no tienen zona etiquetada: la toma abierta no muestra el destino."}
          </p>
          <p className="text-[10.5px] text-[#C9C3FF] mt-1">Las zonas son una guía; el criterio final es del cuerpo técnico.</p>
        </div>
      </div>
  );

  return (
    <>
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Biblioteca de clips</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            {events.filter(isRealEvent).length} clips reales en {REAL_BLOCKS.length} partidos ({REAL_BLOCKS.map((b) => b.short).join(" · ")}) + {events.filter((e) => !isRealEvent(e)).length} jugadas de muestra
          </p>
        </div>
        <form
          className="search"
          onSubmit={(ev) => {
            ev.preventDefault();
            setParams({ q: qDraft.trim() || null });
          }}
        >
          <IconSearch />
          <input
            value={qDraft}
            onChange={(e) => setQDraft(e.target.value)}
            placeholder="Buscar jugada o jugador…"
            aria-label="Buscar jugada o jugador"
          />
        </form>
      </div>

      {shortcuts}

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-[7px]">
          <button className={`chip${category === "all" && !players.length && !sourceReal ? " on" : ""}`} onClick={() => { setCategory("all"); setParams({ players: null, match: null, fuente: null }); }}>
            Todos
          </button>
          <button className={`chip${category === "arqueros" ? " on" : ""}`} onClick={() => setCategory("arqueros")}>
            Arqueros
          </button>
          <button className={`chip${category === "pelota_parada" ? " on" : ""}`} onClick={() => setCategory("pelota_parada")}>
            ABP
          </button>
          {REAL_BLOCKS.map((b) => (
            <button
              key={b.match.id}
              className={`chip tag match-chip${matchFilter === b.match.id ? " on" : ""}`}
              data-match={matchAccent(b.match.id)}
              onClick={() => setParams({ match: matchFilter === b.match.id ? null : b.match.id, category: null, actions: null, fuente: null })}
            >
              <span className="match-dot" />
              Partido real · {b.short}
            </button>
          ))}
          <button
            className={`chip tag${players.includes(DIBU_ID) ? " on" : ""}`}
            onClick={() => setParams({ players: players.includes(DIBU_ID) ? null : DIBU_ID, category: null, actions: null, fuente: null })}
          >
            Dibu Martínez · real
          </button>
          {players.map((id) => {
            const p = playerById(id);
            return p ? (
              <button key={id} className="chip tag on" onClick={() => setParams({ players: players.filter((x) => x !== id).join(",") || null })}>
                {p.displayName} <span className="opacity-60 text-[10px]">✕</span>
              </button>
            ) : null;
          })}
        </div>
        {FILTER_GROUPS.filter((g) => category === "all" || g.id === category).map((group) => (
          <div key={group.id} className="flex flex-wrap gap-[7px] items-center">
            <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase mr-1">{group.label}</span>
            {group.subgroups.flatMap((sg) =>
              sg.actions.map((action) => {
                const on = selected.includes(action);
                return (
                  <button key={action} className={`chip${on ? " tag on" : ""}`} onClick={() => toggleAction(action)}>
                    {ACTION_LABEL[action].replace(/^[^·]+ · /, "") === ACTION_LABEL[action]
                      ? ACTION_LABEL[action]
                      : ACTION_LABEL[action]}
                    {on ? <span className="opacity-60 text-[10px]">✕</span> : null}
                  </button>
                );
              }),
            )}
          </div>
        ))}
      </div>

      {(() => {
        const realClips = filtered.filter(isRealEvent);
        const sampleClips = filtered.filter((e) => {
          if (isRealEvent(e)) return false;
          if (goalCell && goalCellForSampleEvent(e) !== goalCell) return false;
          if (fkCell && fkCellForSampleEvent(e) !== fkCell) return false;
          return true;
        });
        return (
          <>
            {REAL_BLOCKS.map((block, blockIdx) => {
              const blockClips = realClips.filter((e) => e.matchId === block.match.id);
              if (!blockClips.length) return null;
              return (
                <div className="flex flex-col" key={block.match.id}>
                {blockIdx > 0 ? <div className="match-gap" /> : null}
                <div data-match={matchAccent(block.match.id)} className="card match-card overflow-hidden">
                  <div className="match-head py-3.5 pr-3.5 flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="match-tag">Partido real analizado</span>
                        <h2 className="match-name">{splitMatchLabel(block.heading).name}</h2>
                        {splitMatchLabel(block.heading).date ? <span className="match-date">{splitMatchLabel(block.heading).date}</span> : null}
                      </div>
                      <p className="text-[10.5px] text-[#A9A9B6] mt-1.5">{block.subheading} · {block.notice}</p>
                    </div>
                    <span className="match-tag">{blockClips.length} clips</span>
                  </div>
                  <div className="flex text-[9.5px] tracking-[1px] text-[#6E6E7C] font-bold px-3.5 py-2.5 border-b border-[#24242E]">
                    <span className="w-[92px] mr-[13px]">CLIP</span>
                    <span className="flex-1">JUGADA</span>
                    <span className="w-12 text-right">MINUTO</span>
                    <span className="w-8" />
                  </div>
                  {blockClips.map((clip, i) => (
                    <ClipRow key={clip.id} clip={clip} active={i === 0} />
                  ))}
                </div>
                </div>
              );
            })}

            {maps}

            {sampleClips.length > 0 ? (
              <div className="card overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-[#24242E] flex items-center justify-between">
                  <span className="text-[12px] font-semibold">Datos de muestra del prototipo</span>
                  <span className="st lav">Jugadores genéricos · no son estadísticas reales</span>
                </div>
                <div className="flex text-[9.5px] tracking-[1px] text-[#6E6E7C] font-bold px-3.5 py-2.5 border-b border-[#24242E]">
                  <span className="w-[92px] mr-[13px]">CLIP</span>
                  <span className="flex-1">JUGADA</span>
                  <span className="w-12 text-right">MINUTO</span>
                  <span className="w-8" />
                </div>
                {sampleClips.map((clip) => (
                  <ClipRow key={clip.id} clip={clip} active={false} />
                ))}
              </div>
            ) : null}

            {filtered.length === 0 ? (
              <p className="px-4 py-8 text-sm text-[#8A8A98]">No hay clips con esos filtros. Probá otra categoría o limpiá la búsqueda.</p>
            ) : null}

            <div className="flex justify-between text-[10.5px] text-[#6E6E7C] flex-wrap gap-2">
              <span>
                Mostrando {filtered.length} de {events.length} clips
                {realClips.length ? ` · ${realClips.length} reales` : ""}
                {sampleClips.length ? ` · ${sampleClips.length} de muestra` : ""}
              </span>
              <span>Los partidos reales y la muestra están rotulados por separado</span>
            </div>
          </>
        );
      })()}
    </>
  );
}

function ClipRow({ clip, active }: { clip: EventClip; active: boolean }) {
  const player = playerById(clip.playerId);
  const match = matchById(clip.matchId);
  const dur = `0:${clip.clipDurationSeconds.toString().padStart(2, "0").slice(-2)}`;
  const accent = clip.category === "pelota_parada" ? "lavender" : "lime";
  return (
    <Link
      href={`/player?id=${clip.id}`}
      className={`flex items-center gap-[13px] px-3.5 py-2.5 border-b border-[#20202A] last:border-0 ${active ? "bg-[rgba(200,255,62,.05)] shadow-[inset_3px_0_0_#C8FF3E]" : "hover:bg-white/2"}`}
    >
      <PitchThumb accent={accent} duration={dur} />
      <div className="flex-1 min-w-0">
        <div className="text-[12.8px] font-semibold truncate">{clip.title}</div>
        <div className="text-[10.8px] text-[#8A8A98] mt-[3px]">
          {player?.displayName} · {match?.label} · {clip.period === "1T" ? "1.º tiempo" : "2.º tiempo"}
          {originalTimecode(clip) ? ` · video ${originalTimecode(clip)}` : ""}
        </div>
        <div className="flex gap-1.5 mt-1.5 flex-wrap">
          {isRealEvent(clip) ? <span className="tg">Real</span> : <span className="tg lav">Muestra</span>}
          {clip.tags.includes("repeticion") ? <span className="tg amb">Repetición</span> : null}
          <span className={accent === "lavender" ? "tg lav" : "tg"}>{ACTION_SHORT[clip.action]}</span>
          {clip.pressure ? <span className="tg amb">Bajo presión</span> : null}
          {isRealEvent(clip) ? null : dropZoneForAction(clip.action) ? (
            <span className="tg lav">{DROP_ZONE_LABEL[dropZoneForAction(clip.action)!]}</span>
          ) : fkCellForSampleEvent(clip) ? (
            <span className="tg lav">{FK_CELLS.find((c) => c.id === fkCellForSampleEvent(clip))?.label}</span>
          ) : goalCellForSampleEvent(clip) ? (
            <span className="tg lav">{GOAL_CELLS.find((c) => c.id === goalCellForSampleEvent(clip))?.label}</span>
          ) : null}
        </div>
      </div>
      <div className="w-12 text-right text-[12px] font-bold text-[#9E8CFF] tabular-nums">{clip.matchClock}</div>
      <div className={`w-8 h-8 rounded-full border border-[#33333F] flex items-center justify-center flex-none ${active ? "bg-[#C8FF3E] border-[#C8FF3E] text-[#0E0E12]" : "text-[#EDEDF2]"}`}>
        <IconPlay />
      </div>
    </Link>
  );
}
