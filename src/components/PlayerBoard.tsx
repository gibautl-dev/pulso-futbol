"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ACTION_SHORT } from "@/lib/catalog";
import { defaultEvent, eventById, eventsForMatch, formatClock, matchById, playerById } from "@/lib/fixture";
import type { ActionKey, EventClip } from "@/lib/types";

export function PlayerBoard() {
  const params = useSearchParams();
  const initial = eventById(params.get("id") ?? "") ?? defaultEvent();
  const [currentId, setCurrentId] = useState(initial.id);
  const current = eventById(currentId) ?? initial;
  const match = matchById(current.matchId)!;
  const list = eventsForMatch(current.matchId);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoTime, setVideoTime] = useState(current.videoSeekSeconds);
  const [playing, setPlaying] = useState(false);
  const [actionFilter, setActionFilter] = useState<ActionKey | "all">("all");
  const [onlyPlayer, setOnlyPlayer] = useState(false);

  useEffect(() => {
    const ev = eventById(params.get("id") ?? "");
    if (ev) {
      setCurrentId(ev.id);
      seekTo(ev, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function seekTo(ev: EventClip, autoplay = true) {
    setCurrentId(ev.id);
    const el = videoRef.current;
    if (!el) return;
    const go = () => {
      el.currentTime = ev.videoSeekSeconds + 0.05;
      if (autoplay) void el.play();
    };
    if (el.readyState >= 1) go();
    else el.addEventListener("loadedmetadata", go, { once: true });
  }

  const visible = useMemo(() => {
    return list.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false;
      if (onlyPlayer && e.playerId !== current.playerId) return false;
      return true;
    });
  }, [list, actionFilter, onlyPlayer, current.playerId]);

  const displayClock = useMemo(() => {
    const offset = videoTime - current.videoSeekSeconds;
    return formatClock(current.matchClockSeconds + Math.max(0, offset));
  }, [videoTime, current]);

  const markers = list.map((e) => ({
    ev: e,
    left: `${(e.videoSeekSeconds / match.durationSeconds) * 100}%`,
  }));

  const player = playerById(current.playerId);
  const actionsInMatch = [...new Set(list.map((e) => e.action))];

  return (
    <>
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">
            {match.label} · {current.period === "1T" ? "1.º tiempo" : "2.º tiempo"}
          </h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            Cámara táctica · HD · clic en una etiqueta para saltar al segundo exacto
          </p>
        </div>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1.4fr)_340px] flex-1 min-h-0">
        <div className="card overflow-hidden flex flex-col min-h-0">
          <div className="relative bg-[#162316]">
            <video
              ref={videoRef}
              src={match.videoPath}
              className="w-full aspect-video bg-black"
              controls
              playsInline
              preload="auto"
              onTimeUpdate={(e) => {
                const t = e.currentTarget.currentTime;
                setVideoTime(t);
                const hit = [...list].reverse().find((ev) => t >= ev.videoSeekSeconds - 0.15);
                if (hit && hit.id !== currentId) setCurrentId(hit.id);
              }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
            <div className="absolute left-3 top-3 flex items-center gap-2">
              <span className="st lime tabular-nums">{displayClock}</span>
              <span className="st lav uppercase">
                {ACTION_SHORT[current.action]} · {player?.displayName}
              </span>
            </div>
            <div className="absolute right-3 top-3 text-[10px] font-semibold text-[#C9C3FF] bg-black/60 px-2 py-1 rounded">
              {playing ? "EN REPRODUCCIÓN" : "PAUSA"} · {formatClock(videoTime)} / {formatClock(match.durationSeconds)}
            </div>
            <div className="absolute left-3 bottom-12 st lime pointer-events-none">{current.title}</div>
          </div>
          <div className="px-3 py-3 border-t border-[#24242E]">
            <div
              className="relative h-3 rounded-full bg-[#24242E] cursor-pointer"
              onClick={(ev) => {
                const rect = ev.currentTarget.getBoundingClientRect();
                const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
                const t = ratio * match.durationSeconds;
                const nearest = list.reduce((a, b) =>
                  Math.abs(a.videoSeekSeconds - t) < Math.abs(b.videoSeekSeconds - t) ? a : b,
                );
                seekTo(nearest);
              }}
            >
              <div
                className="absolute top-0 bottom-0 bg-[#C8FF3E]/40 rounded-full"
                style={{ width: `${(videoTime / match.durationSeconds) * 100}%` }}
              />
              {markers.map(({ ev, left }) => (
                <button
                  key={ev.id}
                  title={`${ev.matchClock} · ${ev.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    seekTo(ev);
                  }}
                  className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full ${
                    ev.id === current.id ? "bg-[#C8FF3E] scale-125" : ev.category === "pelota_parada" ? "bg-[#9E8CFF]" : "bg-[#C8FF3E]/80"
                  }`}
                  style={{ left }}
                />
              ))}
            </div>
            <div className="flex justify-between text-[10.5px] text-[#8A8A98] mt-2">
              <span>
                {displayClock} / 90:00 <span className="text-[#6E6E7C]">(reloj de partido de muestra)</span>
              </span>
              <span>Clic → segundo exacto</span>
            </div>
          </div>
        </div>

        <div className="card overflow-hidden flex flex-col min-h-0">
          <div className="px-3.5 py-3 border-b border-[#24242E]">
            <div className="flex items-center justify-between">
              <b className="text-[13px]">Jugadas detectadas</b>
              <span className="text-[10.5px] text-[#8A8A98]">({visible.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <button className={`chip${actionFilter === "all" ? " on" : ""}`} onClick={() => setActionFilter("all")}>
                Todas
              </button>
              {actionsInMatch.map((a) => (
                <button key={a} className={`chip${actionFilter === a ? " on" : ""}`} onClick={() => setActionFilter(a)}>
                  {ACTION_SHORT[a]}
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
              return (
                <button
                  key={ev.id}
                  onClick={() => seekTo(ev)}
                  className={`w-full text-left px-3.5 py-2.5 border-b border-[#20202A] flex gap-3 items-start ${
                    on ? "bg-[rgba(200,255,62,.08)] shadow-[inset_3px_0_0_#C8FF3E]" : ""
                  }`}
                >
                  <span className="text-[12px] font-bold text-[#9E8CFF] tabular-nums w-11 flex-none">{ev.matchClock}</span>
                  <span className="min-w-0">
                    <span className="block text-[12.5px] font-semibold">{ev.title}</span>
                    <span className="block text-[10.5px] text-[#8A8A98] mt-0.5">
                      {ACTION_SHORT[ev.action]} · {pl?.displayName}
                      {on ? ` · ${Math.round(ev.clipDurationSeconds)} s` : ""}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="px-3.5 py-2 text-[10.5px] text-[#6E6E7C] border-t border-[#24242E] flex justify-between">
            <span>Prototipo ilustrativo · Datos de muestra</span>
            <Link href="/clips" className="text-[#C8FF3E]">
              Volver a la biblioteca
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
