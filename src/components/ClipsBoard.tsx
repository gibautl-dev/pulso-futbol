"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ACTION_LABEL, ACTION_SHORT, displaySetPieceText } from "@/lib/catalog";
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

/* Filtros compactos de la biblioteca (módulo Arqueros).
   Pelota parada queda accesible pero sus subfiltros solo se despliegan al elegir ese ámbito
   o al abrir "Más filtros". Rótulos según la metodología del E.A.: Córner, Tiro libre, Penal;
   "ABP" no se usa como nombre paraguas de la pelota parada. Las claves internas no cambian. */
const ARQUERO_ACTIONS: ActionKey[] = [
  "atajada_primer_palo",
  "atajada_mano_cambiada",
  "atajada_mano_a_mano",
  "salida_pies",
  "salida_aerea",
  "distribucion_presion",
  "penal",
  "gol_recibido",
];

const PP_GROUPS: { id: string; label: string; items: { action: ActionKey; label: string }[] }[] = [
  {
    id: "ofensivo",
    label: "Ofensivo",
    items: [
      { action: "corner_favor_cerrado", label: "Córner cerrado" },
      { action: "corner_favor_abierto", label: "Córner abierto" },
      { action: "corner_favor_corto", label: "Córner corto" },
      { action: "corner_favor_primer_palo", label: "Córner primer palo" },
      { action: "corner_favor_segundo_palo", label: "Córner segundo palo" },
      { action: "corner_favor_centro", label: "Córner centro al área" },
    ],
  },
  {
    id: "defensivo",
    label: "Defensivo",
    items: [
      { action: "corner_contra_cerrado", label: "Córner cerrado" },
      { action: "corner_contra_abierto", label: "Córner abierto" },
      { action: "corner_contra_corto", label: "Córner corto" },
      { action: "corner_contra_primer_palo", label: "Córner primer palo" },
      { action: "corner_contra_segundo_palo", label: "Córner segundo palo" },
    ],
  },
  {
    id: "otros",
    label: "Tiros libres y otros",
    items: [
      { action: "tiro_libre_lateral", label: "Tiro libre lateral" },
      { action: "tiro_libre_frontal", label: "Tiro libre frontal" },
      { action: "penal", label: "Penal" },
      { action: "marca_zona", label: "Defensa del espacio / marca" },
    ],
  },
];
const PP_ONLY_ACTIONS = new Set<ActionKey>(PP_GROUPS.flatMap((g) => g.items.map((i) => i.action)).filter((a) => a !== "penal"));

type Scope = Category | "all";
const SCOPES: { id: Scope; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "arqueros", label: "Arqueros" },
  { id: "pelota_parada", label: "Pelota parada" },
];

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
  const [moreOpen, setMoreOpen] = useState(false);

  const category = (params.get("category") as Category | "all" | null) ?? "all";
  const selected = asList(params.get("actions")) as ActionKey[];
  const players = asList(params.get("players"));
  const matchFilter = params.get("match");
  const q = params.get("q") ?? "";
  const sourceReal = params.get("fuente") === "real";

  // Subfiltros de pelota parada: visibles al elegir ese ámbito, al abrir "Más filtros"
  // o si ya hay una jugada de pelota parada seleccionada (p. ej. desde un enlace o un mapa).
  const ppSelectedCount = selected.filter((a) => PP_ONLY_ACTIONS.has(a)).length;
  const ppFilterActive = ppSelectedCount > 0 || Boolean(fkCell);
  const showPpFilters = category === "pelota_parada" || moreOpen || ppFilterActive;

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


  const maps = (
      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
            <h4 className="text-[13px] font-bold">Zonas de caída · pelota parada</h4>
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

      <div className="card px-3 py-2.5 flex flex-col gap-2" data-testid="clips-filters">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="inline-flex rounded-full border border-[#2e2e3a] p-[2px] gap-[2px]" role="group" aria-label="Ámbito" data-testid="clips-scope">
            {SCOPES.map((sc) => {
              const on = category === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  aria-pressed={on}
                  data-scope={sc.id}
                  className={`chip !border-transparent ${on ? "on" : "!bg-transparent"}`}
                  onClick={() => {
                    setGoalCell(null);
                    setFkCell(null);
                    setCategory(sc.id);
                  }}
                >
                  {sc.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Partidos reales y arquero">
            {REAL_BLOCKS.map((b) => (
              <button
                key={b.match.id}
                type="button"
                aria-pressed={matchFilter === b.match.id}
                className={`chip tag match-chip${matchFilter === b.match.id ? " on" : ""}`}
                data-match={matchAccent(b.match.id)}
                onClick={() => setParams({ match: matchFilter === b.match.id ? null : b.match.id, fuente: null })}
              >
                <span className="match-dot" />
                Real · {b.short}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={players.includes(DIBU_ID)}
              className={`chip tag${players.includes(DIBU_ID) ? " on" : ""}`}
              onClick={() => setParams({ players: players.includes(DIBU_ID) ? null : DIBU_ID })}
            >
              Dibu Martínez
            </button>
            {sourceReal ? (
              <button type="button" className="chip on" onClick={() => setParams({ fuente: null })}>
                Solo partidos reales <span className="opacity-60 text-[10px]">✕</span>
              </button>
            ) : null}
            {players
              .filter((id) => id !== DIBU_ID)
              .map((id) => {
                const p = playerById(id);
                return p ? (
                  <button key={id} type="button" className="chip tag on" onClick={() => setParams({ players: players.filter((x) => x !== id).join(",") || null })}>
                    {displaySetPieceText(p.displayName)} <span className="opacity-60 text-[10px]">✕</span>
                  </button>
                ) : null;
              })}
          </div>
        </div>

        {category !== "pelota_parada" ? (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Jugadas de arqueros" data-testid="clips-arqueros-filters">
            <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase mr-1">Arqueros</span>
            {ARQUERO_ACTIONS.map((action) => {
              const on = selected.includes(action);
              return (
                <button key={action} type="button" aria-pressed={on} className={`chip${on ? " tag on" : ""}`} onClick={() => toggleAction(action)}>
                  {ACTION_LABEL[action]}
                  {on ? <span className="opacity-60 text-[10px]">✕</span> : null}
                </button>
              );
            })}
            {category === "all" || ppFilterActive ? (
              <button
                type="button"
                className="chip"
                aria-expanded={showPpFilters}
                aria-controls="clips-pp-filters"
                data-testid="clips-more-filters"
                onClick={() => setMoreOpen((v) => !v)}
              >
                Más filtros de pelota parada
                {ppSelectedCount ? ` · ${ppSelectedCount}` : ""}
                <span aria-hidden className="opacity-70">{showPpFilters ? "▴" : "▾"}</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {showPpFilters ? (
          <div id="clips-pp-filters" className="flex flex-col gap-1.5 pt-2 border-t border-[#24242E]" data-testid="clips-pp-filters">
            {PP_GROUPS.map((g) => (
              <div key={g.id} className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Pelota parada · ${g.label}`}>
                <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase mr-1 w-full sm:w-[118px] sm:flex-none">{g.label}</span>
                {g.items.map(({ action, label }) => {
                  const on = selected.includes(action);
                  return (
                    <button key={`${g.id}-${action}`} type="button" aria-pressed={on} className={`chip${on ? " tag on" : ""}`} onClick={() => toggleAction(action)}>
                      {label}
                      {on ? <span className="opacity-60 text-[10px]">✕</span> : null}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        ) : null}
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
                      <p className="text-[10.5px] text-[#A9A9B6] mt-1.5">{displaySetPieceText(block.subheading)} · {block.notice}</p>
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
        <div className="text-[12.8px] font-semibold truncate">{displaySetPieceText(clip.title)}</div>
        <div className="text-[10.8px] text-[#8A8A98] mt-[3px]">
          {player ? displaySetPieceText(player.displayName) : ""} · {match?.label} · {clip.period === "1T" ? "1.º tiempo" : "2.º tiempo"}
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
