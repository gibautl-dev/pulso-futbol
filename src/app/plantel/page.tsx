import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { events, players } from "@/lib/fixture";

export default function PlantelPage() {
  return (
    <AppShell crumb="Plantel" crumbCurrent="Plantel" path="/plantel" variant="side">
      <div>
        <h1 className="text-[21px] font-bold tracking-tight">Plantel</h1>
        <p className="text-[11.5px] text-[#8A8A98] mt-1">
          Emiliano Martínez con el partido real analizado, más jugadores genéricos de muestra para el prototipo.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {players.map((p) => {
          const n = events.filter((e) => e.playerId === p.id).length;
          return (
            <Link key={p.id} href={`/perfil?id=${p.id}`} className="card p-4 hover:border-[#C8FF3E]/40">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] grid place-items-center font-extrabold text-[#0E0E12]" style={{ background: p.role === "arquero" ? "#C8FF3E" : "#9E8CFF" }}>
                  {p.shirtNumber}
                </div>
                <div>
                  <b className="block">{p.displayName}</b>
                  <span className="text-[11px] text-[#8A8A98]">
                    {p.positionLabel}
                    {p.source === "real" ? " · 1 partido analizado" : ` · ${p.minutesLast6} min de muestra`}
                  </span>
                </div>
              </div>
              <div className="flex gap-1.5 mt-3">
                <span className="st lime">{n} clips</span>
                {p.source === "real" ? (
                  <span className="st lime">Partido real</span>
                ) : (
                  <span className="st lav">Carga {p.loadLabel} · muestra</span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </AppShell>
  );
}
