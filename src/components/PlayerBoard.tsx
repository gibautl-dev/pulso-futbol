"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ACTION_LABEL, ACTION_SHORT } from "@/lib/catalog";
import {
  DROP_ZONES,
  GOAL_CELLS,
  SAMPLE_LABEL,
  dropZoneForAction,
  FK_CELLS,
  fkCellForSampleEvent,
  goalCellForSampleEvent,
} from "@/data/sample-extra";
import { DropZoneMap, FreeKickMap, GoalMap } from "./SetPieceViz";
import {
  clipSrc,
  defaultEvent,
  eventById,
  eventsForMatch,
  formatClock,
  isRealEvent,
  matchById,
  originalTimecode,
  playerById,
  seekSeconds,
} from "@/lib/fixture";
import type { ActionKey, EventClip } from "@/lib/types";
import { matchAccent, splitMatchLabel } from "@/lib/matchAccent";

const MATCH_TIMELINE_END = 96 * 60;

export function PlayerBoard() {
  const params = useSearchParams();
  const router = useRouter();
  const initial = eventById(params.get("id") ?? "") ?? defaultEvent();
  const [currentId, setCurrentId] = useState(initial.id);
  const current = eventById(currentId) ?? initial;
  const match = matchById(current.matchId)!;
  const list = eventsForMatch(current.matchId);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoTime, setVideoTime] = useState(seekSeconds(current));
  const [playing, setPlaying] = useState(false);
  const [actionFilter, setActionFilter] = useState<ActionKey | "all">("all");
  const [onlyPlayer, setOnlyPlayer] = useState(false);

  const real = isRealEvent(current);
  const src = clipSrc(current);
  const actionSeek = seekSeconds(current);
  const mediaDuration = real ? current.clipDurationSeconds : match.durationSeconds;

  useEffect(() => {
    const requested = params.get("id") ?? "";
    const ev = eventById(requested);
    if (ev) setCurrentId(ev.id);
    if (ev && requested && requested !== ev.id) {
      const sp = new URLSearchParams(params.toString());
      sp.set("id", ev.id);
      router.replace(`/player?${sp.toString()}`, { scroll: false });
    }
  }, [params, router]);

  useEffect(() => {
    const ev = eventById(currentId) ?? current;
    const el = videoRef.current;
    if (!el) return;
    const target = seekSeconds(ev) + 0.05;
    const go = () => {
      el.currentTime = target;
      void el.play();
    };
    if (el.readyState >= 1) go();
    else el.addEventListener("loadedmetadata", go, { once: true });
  }, [currentId, src]);

  function select(ev: EventClip) {
    setCurrentId(ev.id);
  }

  const visible = useMemo(() => {
    return list.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false;
      if (onlyPlayer && e.playerId !== current.playerId) return false;
      return true;
    });
  }, [list, actionFilter, onlyPlayer, current.playerId]);

  const displayClock = useMemo(() => {
    const offset = videoTime - actionSeek;
    return formatClock(current.matchClockSeconds + offset);
  }, [videoTime, current, actionSeek]);

  const sourceCode = originalTimecode(current);
  const player = playerById(current.playerId);
  const actionsInMatch = [...new Set(list.map((e) => e.action))];

  return (
    <>
      <div data-match={matchAccent(current.matchId)} className="match-head match-card rounded-[12px] py-3.5 pr-4 flex items-center justify-between gap-3 flex-wrap border border-[#24242E] bg-[#121218]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="match-tag">{real ? "Partido real analizado" : "Muestra"}</span>
            <h1 className="match-name">{splitMatchLabel(match.label).name}</h1>
            {splitMatchLabel(match.label).date ? <span className="match-date">{splitMatchLabel(match.label).date}</span> : null}
            <span className="text-[12px] font-semibold text-[#C4C4CF]">{current.period === "1T" ? "1.º tiempo" : "2.º tiempo"}</span>
          </div>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            {real
              ? "Clip real recortado y verificado en imagen · salto al segundo exacto de la acción"
              : "Cámara táctica de muestra · HD · clic en una etiqueta para saltar al segundo exacto"}
          </p>
        </div>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1.4fr)_340px] flex-1 min-h-0">
        <div data-match={matchAccent(current.matchId)} className="card match-card overflow-hidden flex flex-col min-h-0">
          <div className="relative bg-[#162316]">
            <video
              key={src}
              ref={videoRef}
              src={src}
              className="w-full aspect-video bg-black"
              controls
              playsInline
              preload="auto"
              onTimeUpdate={(e) => {
                setVideoTime(e.currentTarget.currentTime);
              }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
            <div className="absolute left-3 top-3 flex items-center gap-2 flex-wrap">
              <span className="st lime tabular-nums">{current.matchClock}</span>
              {sourceCode ? <span className="st tabular-nums">Video original {sourceCode}</span> : null}
              <span className="st lav uppercase">
                {ACTION_SHORT[current.action]} · {player?.displayName}
              </span>
            </div>
            <div className="absolute right-3 top-3 text-[10px] font-semibold text-[#C9C3FF] bg-black/60 px-2 py-1 rounded">
              {playing ? "EN REPRODUCCIÓN" : "PAUSA"} · {formatClock(videoTime)} / {formatClock(mediaDuration)}
            </div>
            <div className="absolute left-3 bottom-12 st lime pointer-events-none">{current.title}</div>
          </div>
          <div className="px-3 py-3 border-t border-[#24242E]">
            <div
              className="relative h-3 rounded-full bg-[#24242E] cursor-pointer"
              onClick={(ev) => {
                const rect = ev.currentTarget.getBoundingClientRect();
                const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
                const t = ratio * mediaDuration;
                const el = videoRef.current;
                if (el) el.currentTime = t;
              }}
            >
              <div
                className="absolute top-0 bottom-0 bg-[#C8FF3E]/40 rounded-full"
                style={{ width: `${mediaDuration ? (videoTime / mediaDuration) * 100 : 0}%` }}
              />
              <button
                title="Segundo exacto de la acción"
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#C8FF3E] scale-125"
                style={{ left: `${mediaDuration ? (actionSeek / mediaDuration) * 100 : 0}%` }}
                onClick={(e) => {
                  e.stopPropagation();
                  const el = videoRef.current;
                  if (el) el.currentTime = actionSeek;
                }}
              />
            </div>
            {real ? (
              <div className="relative h-3 rounded-full bg-[#24242E] cursor-pointer mt-2">
                {list.map((ev) => (
                  <button
                    key={ev.id}
                    title={`${ev.matchClock} · ${ev.title}`}
                    onClick={() => select(ev)}
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full ${
                      ev.id === current.id
                        ? "bg-[#C8FF3E] scale-125"
                        : ev.category === "pelota_parada"
                          ? "bg-[#9E8CFF]"
                          : "bg-[#C8FF3E]/80"
                    }`}
                    style={{ left: `${(ev.matchClockSeconds / MATCH_TIMELINE_END) * 100}%` }}
                  />
                ))}
              </div>
            ) : null}
            <div className="flex justify-between text-[10.5px] text-[#8A8A98] mt-2 gap-3 flex-wrap">
              <span>
                Reloj de partido {displayClock}
                {sourceCode ? <span className="text-[#C9C3FF]"> · timecode original {sourceCode}</span> : null}
                {!real ? <span className="text-[#6E6E7C]"> (reloj de partido de muestra)</span> : null}
              </span>
              <span>Clic → segundo exacto de la acción</span>
            </div>
            {real && current.detail ? (
              <p className="text-[11.5px] text-[#DADAE3] leading-relaxed mt-2">{current.detail}</p>
            ) : !real && current.detail ? (
              <p className="text-[11.5px] text-[#DADAE3] leading-relaxed mt-2">{current.detail}</p>
            ) : null}
            <ZonePanel event={current} real={real} />
          </div>
        </div>

        <div data-match={matchAccent(current.matchId)} className="card match-card overflow-hidden flex flex-col min-h-0">
          <div className="px-3.5 py-3 border-b border-[#24242E]">
            <div className="flex items-center justify-between">
              <b className="text-[13px]">{real ? "Jugadas verificadas" : "Jugadas detectadas"}</b>
              <span className="text-[10.5px] text-[#8A8A98]">({visible.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <button className={`chip${actionFilter === "all" ? " on" : ""}`} onClick={() => setActionFilter("all")}>
                Todas
              </button>
              {actionsInMatch.map((a) => (
                <button key={a} className={`chip${actionFilter === a ? " on" : ""}`} onClick={() => setActionFilter(a)}>
                  {ACTION_LABEL[a]}
                </button>
              ))}
              <button className={`chip${onlyPlayer ? " tag on" : ""}`} onClick={() => setOnlyPlayer((v) => !v)}>
                {player?.displayName}
              </button>
              <span className="chip">{current.period === "1T" ? "1.º tiempo" : "2.º tiempo"}</span>
            </div>
          </div>
          <div className="overflow-auto flex-1">
            {visible.map((ev) => {
              const on = ev.id === current.id;
              const pl = playerById(ev.playerId);
              const code = originalTimecode(ev);
              return (
                <button
                  key={ev.id}
                  onClick={() => select(ev)}
                  className={`w-full text-left px-3.5 py-2.5 border-b border-[#20202A] flex gap-3 items-start ${
                    on ? "bg-[rgba(200,255,62,.08)] shadow-[inset_3px_0_0_#C8FF3E]" : ""
                  }`}
                >
                  <span className="text-[12px] font-bold text-[#9E8CFF] tabular-nums w-11 flex-none">{ev.matchClock}</span>
                  <span className="min-w-0">
                    <span className="block text-[12.5px] font-semibold">{ev.title}</span>
                    <span className="block text-[10.5px] text-[#8A8A98] mt-0.5">
                      {ACTION_SHORT[ev.action]} · {pl?.displayName}
                      {code ? ` · ${code}` : ""}
                      {on ? ` · ${Math.round(ev.clipDurationSeconds)} s` : ""}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="px-3.5 py-2 text-[10.5px] text-[#6E6E7C] border-t border-[#24242E] flex justify-between gap-2">
            <span>
              {real
                ? `Partido real analizado · ${list.length} clips verificados en imagen`
                : "Prototipo ilustrativo · Datos de muestra"}
            </span>
            <Link href="/clips" className="text-[#C8FF3E]">
              Volver a la biblioteca
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

function ZonePanel({ event, real }: { event: EventClip; real: boolean }) {
  const zone = dropZoneForAction(event.action);
  const cell = goalCellForSampleEvent(event);
  if (real) return null;
  const fk = fkCellForSampleEvent(event);
  if (fk) {
    const label = FK_CELLS.find((c) => c.id === fk)?.label;
    return (
      <div className="mt-3 rounded-[10px] border border-[#24242E] px-3 py-2.5 bg-[#121218]">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
          <b className="text-[12px]">Zona del tiro libre · {label}</b>
          <span className="st lav">Muestra · ilustrativo, no real</span>
        </div>
        <FreeKickMap counts={{ [fk]: 1 }} active={fk} />
        <p className="text-[10.5px] text-[#C9C3FF] mt-1.5">Las zonas son una guía; el criterio final es del cuerpo técnico.</p>
      </div>
    );
  }
  if (zone) {
    const label = DROP_ZONES.find((z) => z.id === zone)?.label;
    return (
      <div className="mt-3 rounded-[10px] border border-[#24242E] px-3 py-2.5 bg-[#121218]">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
          <b className="text-[12px]">Zona de caída · {label}</b>
          <span className="st lav">{SAMPLE_LABEL}</span>
        </div>
        <DropZoneMap counts={{ [zone]: 1 }} active={zone} />
      </div>
    );
  }
  if (cell) {
    const label = GOAL_CELLS.find((c) => c.id === cell)?.label;
    return (
      <div className="mt-3 rounded-[10px] border border-[#24242E] px-3 py-2.5 bg-[#121218]">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
          <b className="text-[12px]">Mapa de arco · {label}</b>
          <span className="st lav">{SAMPLE_LABEL}</span>
        </div>
        <GoalMap counts={{ [cell]: 1 }} active={cell} />
      </div>
    );
  }
  return (
    <div className="mt-3 text-[11px] text-[#8A8A98]">
      <span className="st lav mr-2">{SAMPLE_LABEL}</span>
      Esta acción no tiene zona de caída asignada.
    </div>
  );
}
