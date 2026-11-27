"use client";

import Link from "next/link";
import { metrics, playerById } from "@/lib/fixture";
import type { ActionKey } from "@/lib/types";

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
          Últimos 6 partidos · cada diferencia enlazada a su clip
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
