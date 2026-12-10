"use client";

import Link from "next/link";
import { DIBU_ID } from "@/data/real-brentford-chelsea";
import { REAL_PROFILES } from "@/data/real-matches";
import { ACTION_SHORT } from "@/lib/catalog";
import { eventById, events, metrics, playerById } from "@/lib/fixture";
import type { ActionKey } from "@/lib/types";
import { matchAccent } from "@/lib/matchAccent";

const LEFT = "gk-1";
const RIGHT = "gk-12";

function clipHref(action: ActionKey | ActionKey[] | null) {
  const actions = !action ? "" : Array.isArray(action) ? action.join(",") : action;
  const sp = new URLSearchParams();
  sp.set("players", `${LEFT},${RIGHT}`);
  sp.set("category", "arqueros");
  if (actions) sp.set("actions", actions);
  return `/clips?${sp.toString()}`;
}

export function ComparadorBoard() {
  const a = playerById(LEFT)!;
  const b = playerById(RIGHT)!;
  const maxFor = (key: string) => {
    const m = metrics.find((x) => x.key === key)!;
    return Math.max(m.values[LEFT].numeric, m.values[RIGHT].numeric, 1);
  };

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[21px] font-bold tracking-tight">Comparador de arqueros</h1>
        <p className="text-[12px] text-[#DADAE3] leading-relaxed max-w-[900px]">
          <span className="st lime mr-2">Real</span>
          El arquero real analizado es <b>Dibu (Emiliano Martínez)</b>, a partir de clips etiquetados de partidos reales: cada conteo lleva al clip que lo explica.
        </p>
        <p className="text-[12px] text-[#8A8A98] leading-relaxed max-w-[900px]">
          <span className="st lav mr-2">Muestra</span>
          La comparación lado a lado más abajo (Arquero #1 vs #12) usa jugadores genéricos y métricas ilustrativas: es de muestra, no son estadísticas reales.
        </p>
      </div>

      {REAL_PROFILES[DIBU_ID].blocks.map((block) => {
        const blockEvents = events.filter((e) => e.matchId === block.matchId && e.playerId === DIBU_ID);
        return (
          <div key={block.matchId} data-match={matchAccent(block.matchId)} className="card match-card overflow-hidden p-4 flex flex-col gap-3">
            <div className="match-head -mx-4 -mt-4 py-3.5 pr-4 flex items-start justify-between gap-3 flex-wrap">
              <div className="pl-4">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="match-tag">Partido real analizado</span>
                  <h2 className="match-name">{block.title.split(" · ")[0]}</h2>
                  {block.title.split(" · ")[1] && /\d{4}/.test(block.title.split(" · ")[1]) ? (
                    <span className="match-date">{block.title.split(" · ")[1]}</span>
                  ) : null}
                  <span className="text-[11.5px] font-semibold text-[#C4C4CF]">
                    Emiliano “Dibu” Martínez
                    {block.title.split(" · ").slice(2).length ? ` · ${block.title.split(" · ").slice(2).join(" · ")}` : ""}
                  </span>
                </div>
                <p className="text-[11px] text-[#C9C3FF] mt-1 leading-relaxed">{block.notice}</p>
              </div>
              <Link href={`/perfil?id=${DIBU_ID}`} className="cta">
                Ver ficha real →
              </Link>
            </div>
            <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-5">
              {block.counts.map((row) => (
                <div key={row.key} className="border border-[#24242E] rounded-[10px] p-3 bg-[#121218] flex flex-col gap-2">
                  <b className="text-[14px] leading-tight">{row.label}</b>
                  <span className="text-[10px] text-[#8A8A98]">{row.hint}</span>
                  <div className="flex flex-col gap-1 mt-auto">
                    {row.eventIds.map((eid) => {
                      const ev = eventById(eid);
                      if (!ev) return null;
                      return (
                        <Link key={eid} href={`/player?id=${eid}`} className="chip tag match-chip">
                          {ev.matchClock} · {ACTION_SHORT[ev.action]}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {blockEvents.map((ev) => (
                <Link key={ev.id} href={`/player?id=${ev.id}`} className="chip match-chip">
                  {ev.matchClock} · {ev.title}
                </Link>
              ))}
            </div>
          </div>
        );
      })}

      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[16px] font-bold">Comparación lado a lado (muestra) · Arquero #1 vs Arquero #12</h2>
          <p className="text-[11px] text-[#8A8A98] mt-1">Jugadores genéricos y métricas ilustrativas. No son estadísticas reales ni se mezclan con los partidos reales de Dibu.</p>
        </div>
        <span className="st lav">Datos de muestra</span>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-[11px] bg-[#16161D] border border-[rgba(200,255,62,.45)]">
          <div className="w-9 h-9 rounded-[10px] bg-[#C8FF3E] text-[#0E0E12] font-extrabold text-sm grid place-items-center">
            {a.shirtNumber}
          </div>
          <div>
            <b className="block text-[14px]">{a.displayName}</b>
            <span className="text-[10.5px] text-[#8A8A98]">Jugador genérico · {a.minutesLast6} min</span>
          </div>
        </div>
        <div className="text-[12px] font-extrabold text-[#6E6E7C]">VS</div>
        <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-[11px] bg-[#16161D] border border-[rgba(158,140,255,.45)] justify-end text-right">
          <div>
            <b className="block text-[14px]">{b.displayName}</b>
            <span className="text-[10.5px] text-[#8A8A98]">Jugador genérico · {b.minutesLast6} min</span>
          </div>
          <div className="w-9 h-9 rounded-[10px] bg-[#9E8CFF] text-[#0E0E12] font-extrabold text-sm grid place-items-center">
            {b.shirtNumber}
          </div>
        </div>
      </div>

      <div className="card px-4 py-3 flex flex-col justify-around flex-1">
        {metrics.map((m) => {
          const left = m.values[LEFT];
          const right = m.values[RIGHT];
          const max = maxFor(m.key) * 1.15;
          const leftWins = left.numeric >= right.numeric;
          return (
            <div key={m.key} className="grid grid-cols-[62px_1fr_200px_1fr_62px] items-center gap-3 py-2">
              <div className="text-[15px] font-bold tabular-nums text-right" style={{ color: "#C8FF3E", opacity: leftWins ? 1 : 0.7 }}>
                {left.label}
              </div>
              <div className="h-2.5 rounded-[5px] bg-[#24242E] relative overflow-hidden">
                <i
                  className="absolute top-0 bottom-0 right-0 rounded-[5px] bg-[#C8FF3E]"
                  style={{ width: `${(left.numeric / max) * 100}%`, opacity: leftWins ? 1 : 0.5 }}
                />
              </div>
              <div className="text-center">
                <div className="text-[12px] font-semibold text-[#D7D7E0]">{m.label}</div>
                <small className="block text-[9.5px] text-[#6E6E7C] font-medium mt-0.5">{m.window}</small>
              </div>
              <div className="h-2.5 rounded-[5px] bg-[#24242E] relative overflow-hidden">
                <i
                  className="absolute top-0 bottom-0 left-0 rounded-[5px] bg-[#9E8CFF]"
                  style={{ width: `${(right.numeric / max) * 100}%`, opacity: !leftWins ? 1 : 0.5 }}
                />
              </div>
              <div className="text-[15px] font-bold tabular-nums" style={{ color: "#C9C3FF", opacity: !leftWins ? 1 : 0.7 }}>
                {right.label}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <span className="text-[10.5px] text-[#8A8A98]">
          Muestra · últimos 6 partidos ilustrativos · cada diferencia enlazada a su clip de muestra
        </span>
        <div className="flex gap-2 flex-wrap">
          {metrics
            .filter((m) => m.actionFilter)
            .map((m) => (
              <Link key={m.key} href={clipHref(m.actionFilter)} className="chip tag">
                Clips · {m.label}
              </Link>
            ))}
          <Link href={clipHref(null)} className="cta">
            Ver clips comparados →
          </Link>
        </div>
      </div>
    </>
  );
}
