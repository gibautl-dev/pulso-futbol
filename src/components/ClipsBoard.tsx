"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ACTION_LABEL, ACTION_SHORT } from "@/lib/catalog";
import { DIBU_ID, REAL_MATCH_ID } from "@/data/real-brentford-chelsea";
import { ARG_BENIN_MATCH_ID } from "@/data/real-arg-benin";
import { REAL_BLOCKS } from "@/data/real-matches";
import { matchAccent, splitMatchLabel } from "@/lib/matchAccent";
import {
  GOAL_CELLS,
  SAMPLE_LABEL,
  goalCellForSampleEvent,
  samplePenaltyCounts,
  type GoalCell,
} from "@/data/sample-extra";
import { events, isRealEvent, matchById, originalTimecode, playerById } from "@/lib/fixture";
import type { ActionKey, EventClip } from "@/lib/types";
import { IconPlay, IconSearch } from "./Icons";
import { PitchThumb } from "./PitchThumb";
import { GoalMap } from "./SetPieceViz";

function asList(value: string | null): string[] {
  return value ? value.split(",").filter(Boolean) : [];
}

/* Biblioteca del módulo Arqueros: muestra únicamente clips de arqueros.
   La pelota parada vive en su propio módulo (/pelota-parada); los enlaces viejos con
   category=pelota_parada o con jugadas de pelota parada se redirigen allí desde la página. */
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
const ARQUERO_ACTION_SET = new Set<ActionKey>(ARQUERO_ACTIONS);

/** Solo clips de arqueros: base de toda la biblioteca. */
const keeperEvents = events.filter((e) => e.category === "arqueros");

/* Subtítulos por partido en esta biblioteca: solo lo relativo a arqueros (sin pelota parada ni sus conteos). */
const KEEPER_SUBHEADING: Record<string, string> = {
  [ARG_BENIN_MATCH_ID]: "Amistoso internacional · Dibu Martínez (#23) · clips de arqueros verificados en imagen",
  [REAL_MATCH_ID]: "Premier League Fecha 5 · Dibu Martínez en Chelsea · clips de arqueros verificados en imagen",
};

export function ClipsBoard() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [qDraft, setQDraft] = useState(params.get("q") ?? "");
  const [goalCell, setGoalCell] = useState<GoalCell | null>(null);

  // Solo acciones de arquero: una acción de pelota parada en la URL no filtra nada acá.
  const selected = (asList(params.get("actions")) as ActionKey[]).filter((x) => ARQUERO_ACTION_SET.has(x));
  const players = asList(params.get("players"));
  const matchFilter = params.get("match");
  const q = params.get("q") ?? "";
  const sourceReal = params.get("fuente") === "real";
  const noFilters = !selected.length && !players.length && !matchFilter && !sourceReal && !q.trim() && !goalCell;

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

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return keeperEvents.filter((e) => {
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
  }, [selected, players, q, matchFilter, sourceReal]);

  const sampleEvents = keeperEvents.filter((e) => !isRealEvent(e));
  const penaltyCounts = samplePenaltyCounts(sampleEvents);

  function selectGoal(cell: GoalCell | null) {
    const next = cell === goalCell ? null : cell;
    setGoalCell(next);
    setParams({ actions: next ? "penal" : null, players: null });
  }

  const maps = (
      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
            <h4 className="text-[13px] font-bold">¿Dónde patearon los penales?</h4>
            <span className="st lav">Muestra · ilustrativo</span>
          </div>
          <GoalMap counts={penaltyCounts} active={goalCell} onSelect={selectGoal} />
          <p className="text-[10.5px] text-[#8A8A98] mt-2">
            {goalCell
              ? `${GOAL_CELLS.find((c) => c.id === goalCell)?.label}: ${penaltyCounts[goalCell] ?? 0} remates de muestra.`
              : "Tres penales de muestra anotados a partir del detalle escrito (lavanda). Clic en una zona para filtrar."}
          </p>
        </div>
      </div>
  );

  return (
    <>
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Biblioteca de clips</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            {keeperEvents.filter(isRealEvent).length} clips reales de arqueros en {REAL_BLOCKS.length} partidos ({REAL_BLOCKS.map((b) => b.short).join(" · ")}) + {keeperEvents.filter((e) => !isRealEvent(e)).length} jugadas de muestra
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
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Partidos reales y arquero">
          <button
            type="button"
            className={`chip${noFilters ? " on" : ""}`}
            aria-pressed={noFilters}
            data-testid="clips-all"
            onClick={() => {
              setGoalCell(null);
              setQDraft("");
              setParams({ actions: null, players: null, match: null, fuente: null, q: null, category: null });
            }}
          >
            Todos
          </button>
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
                  {p.displayName} <span className="opacity-60 text-[10px]">✕</span>
                </button>
              ) : null;
            })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Jugadas de arqueros" data-testid="clips-arqueros-filters">
          <span className="text-[9.5px] tracking-[1.1px] text-[#6E6E7C] font-bold uppercase mr-1">Jugada</span>
          {ARQUERO_ACTIONS.map((action) => {
            const on = selected.includes(action);
            return (
              <button key={action} type="button" aria-pressed={on} className={`chip${on ? " tag on" : ""}`} onClick={() => toggleAction(action)}>
                {ACTION_LABEL[action]}
                {on ? <span className="opacity-60 text-[10px]">✕</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      {(() => {
        const realClips = filtered.filter(isRealEvent);
        const sampleClips = filtered.filter((e) => {
          if (isRealEvent(e)) return false;
          if (goalCell && goalCellForSampleEvent(e) !== goalCell) return false;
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
                      <p className="text-[10.5px] text-[#A9A9B6] mt-1.5">{KEEPER_SUBHEADING[block.match.id] ?? block.subheading} · {block.notice}</p>
                    </div>
                    <span className="match-tag">{blockClips.length} {blockClips.length === 1 ? "clip" : "clips"}</span>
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
                Mostrando {realClips.length + sampleClips.length} de {keeperEvents.length} clips de arqueros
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
  const accent = "lime";
  return (
    <Link
      href={`/player?id=${clip.id}`}
      className={`flex items-center gap-[13px] px-3.5 py-2.5 border-b border-[#20202A] last:border-0 ${active ? "bg-[rgba(200,255,62,.05)] shadow-[inset_3px_0_0_#C8FF3E]" : "hover:bg-white/2"}`}
    >
      <PitchThumb accent={accent} duration={dur} />
      <div className="flex-1 min-w-0">
        <div className="text-[12.8px] font-semibold truncate">{clip.title.replace(/^ABP · penal/i, "Penal")}</div>
        <div className="text-[10.8px] text-[#8A8A98] mt-[3px]">
          {player?.displayName ?? ""} · {match?.label} · {clip.period === "1T" ? "1.º tiempo" : "2.º tiempo"}
          {originalTimecode(clip) ? ` · video ${originalTimecode(clip)}` : ""}
        </div>
        <div className="flex gap-1.5 mt-1.5 flex-wrap">
          {isRealEvent(clip) ? <span className="tg">Real</span> : <span className="tg lav">Muestra</span>}
          {clip.tags.includes("repeticion") ? <span className="tg amb">Repetición</span> : null}
          <span className="tg">{ACTION_SHORT[clip.action]}</span>
          {clip.pressure ? <span className="tg amb">Bajo presión</span> : null}
          {!isRealEvent(clip) && goalCellForSampleEvent(clip) ? (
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
