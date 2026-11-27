"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ACTION_LABEL, ACTION_SHORT, FILTER_GROUPS } from "@/lib/catalog";
import { DIBU_ID, REAL_NOTICE } from "@/data/real-brentford-chelsea";
import { events, isRealEvent, matchById, originalTimecode, playerById } from "@/lib/fixture";
import type { ActionKey, Category, EventClip } from "@/lib/types";
import { IconPlay, IconSearch } from "./Icons";
import { PitchThumb } from "./PitchThumb";

function asList(value: string | null): string[] {
  return value ? value.split(",").filter(Boolean) : [];
}

export function ClipsBoard() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [qDraft, setQDraft] = useState(params.get("q") ?? "");

  const category = (params.get("category") as Category | "all" | null) ?? "all";
  const selected = asList(params.get("actions")) as ActionKey[];
  const players = asList(params.get("players"));
  const q = params.get("q") ?? "";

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
  }, [category, selected, players, q]);

  return (
    <>
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Biblioteca de clips</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            {events.filter(isRealEvent).length} clips reales de Dibu Martínez en Brentford vs Chelsea + {events.filter((e) => !isRealEvent(e)).length} jugadas de muestra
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

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-[7px]">
          <button className={`chip${category === "all" && !players.length ? " on" : ""}`} onClick={() => { setCategory("all"); setParams({ players: null }); }}>
            Todo el plantel
          </button>
          <button className={`chip${category === "arqueros" ? " on" : ""}`} onClick={() => setCategory("arqueros")}>
            Arqueros
          </button>
          <button className={`chip${category === "pelota_parada" ? " on" : ""}`} onClick={() => setCategory("pelota_parada")}>
            Pelota parada
          </button>
          <button
            className={`chip tag${players.includes(DIBU_ID) ? " on" : ""}`}
            onClick={() => setParams({ players: players.includes(DIBU_ID) ? null : DIBU_ID, category: null, actions: null })}
          >
            Partido real · Dibu Martínez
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
        const sampleClips = filtered.filter((e) => !isRealEvent(e));
        return (
          <>
            {realClips.length > 0 ? (
              <div className="card overflow-hidden">
                <div className="px-3.5 py-3 border-b border-[#24242E] flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="st lime">Partido real analizado</span>
                      <h2 className="text-[14px] font-bold">Emiliano “Dibu” Martínez · Brentford 3-0 Chelsea (18 sep 2026)</h2>
                    </div>
                    <p className="text-[10.5px] text-[#8A8A98] mt-1">Premier League Fecha 5 · 9 clips verificados en imagen · {REAL_NOTICE}</p>
                  </div>
                </div>
                <div className="flex text-[9.5px] tracking-[1px] text-[#6E6E7C] font-bold px-3.5 py-2.5 border-b border-[#24242E]">
                  <span className="w-[92px] mr-[13px]">CLIP</span>
                  <span className="flex-1">JUGADA</span>
                  <span className="w-12 text-right">MINUTO</span>
                  <span className="w-8" />
                </div>
                {realClips.map((clip, i) => (
                  <ClipRow key={clip.id} clip={clip} active={i === 0} />
                ))}
              </div>
            ) : null}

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
              <span>El partido real y la muestra están rotulados por separado</span>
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
          <span className={accent === "lavender" ? "tg lav" : "tg"}>{ACTION_SHORT[clip.action]}</span>
          {clip.pressure ? <span className="tg amb">Bajo presión</span> : null}
        </div>
      </div>
      <div className="w-12 text-right text-[12px] font-bold text-[#9E8CFF] tabular-nums">{clip.matchClock}</div>
      <div className={`w-8 h-8 rounded-full border border-[#33333F] flex items-center justify-center flex-none ${active ? "bg-[#C8FF3E] border-[#C8FF3E] text-[#0E0E12]" : "text-[#EDEDF2]"}`}>
        <IconPlay />
      </div>
    </Link>
  );
}
