import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { SAMPLE_LABEL } from "@/data/sample-extra";
import { actionLabelFor } from "@/lib/catalog";
import { matchById, playerById, events } from "@/lib/fixture";
import { COMPETENCIA_KEEPERS, EFICIENCIA, NO_HUBO, informeCompetencia } from "@/lib/metodologia/competencia";

export const dynamic = "force-dynamic";

export default async function InformePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const id = typeof sp.id === "string" && COMPETENCIA_KEEPERS.includes(sp.id) ? sp.id : COMPETENCIA_KEEPERS[0];
  const player = playerById(id)!;
  const matchIds = [...new Set(events.filter((e) => e.playerId === id && e.source !== "real").map((e) => e.matchId))].sort(
    (a, b) => (matchById(a)?.sequence ?? 0) - (matchById(b)?.sequence ?? 0),
  );
  const partido = typeof sp.partido === "string" && matchIds.includes(sp.partido) ? sp.partido : null;
  const filas = informeCompetencia(id, partido);
  const total = filas.reduce((n, f) => n + f.acciones.length, 0);
  const href = (p: { id?: string; partido?: string | null }) => {
    const q = new URLSearchParams({ id: p.id ?? id });
    const pt = p.partido === undefined ? partido : p.partido;
    if (pt) q.set("partido", pt);
    return "/informe?" + q.toString();
  };

  return (
    <AppShell crumb="Informes" crumbCurrent="Comportamiento técnico en competencia" path="/informe" variant="rail">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Comportamiento técnico en competencia</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">
            Acciones por tipo, calificadas Eficiente / Eficaz / Deficiente · cada acción abre su clip. {player.displayName} · {total} acciones
            {partido ? " · " + (matchById(partido)?.label ?? partido) : " · todos los partidos de la muestra"}.
          </p>
        </div>
        <span className="st lav">{SAMPLE_LABEL} · calificaciones ilustrativas</span>
      </div>

      <div className="card p-3 flex flex-col gap-2">
        <div className="flex gap-1.5 flex-wrap items-center">
          <span className="text-[11px] text-[#8A8A98] w-[62px]">Arquero</span>
          {COMPETENCIA_KEEPERS.map((k) => (
            <Link key={k} href={href({ id: k, partido: null })} className={"chip" + (k === id ? " on" : "")}>
              {playerById(k)?.displayName}
            </Link>
          ))}
        </div>
        <div className="flex gap-1.5 flex-wrap items-center">
          <span className="text-[11px] text-[#8A8A98] w-[62px]">Partido</span>
          <Link href={href({ partido: null })} className={"chip" + (!partido ? " on" : "")}>
            Todos
          </Link>
          {matchIds.map((m) => (
            <Link key={m} href={href({ partido: m })} className={"chip" + (partido === m ? " on" : "")}>
              {matchById(m)?.label ?? m}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="informe-grid">
        {filas.map((f) => {
          const n = f.acciones.length;
          return (
            <div key={f.id} className="card p-3.5 flex flex-col gap-2 min-w-0 overflow-hidden">
              <div className="flex items-baseline justify-between gap-2">
                <b className="text-[13.5px] leading-tight">{f.label}</b>
                <span className="text-[11px] text-[#8A8A98] tabular-nums">Acciones / {n}</span>
              </div>
              {n === 0 ? (
                <div className="text-[11.5px] text-[#6E6E7C] flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#3a3a46] inline-block" /> {NO_HUBO}
                </div>
              ) : (
                <>
                  <div className="flex h-[10px] rounded-full overflow-hidden bg-[#1c1c26]">
                    {EFICIENCIA.map((e) =>
                      f.conteo[e.id] ? <div key={e.id} style={{ width: (f.conteo[e.id] / n) * 100 + "%", background: e.color }} title={e.label} /> : null,
                    )}
                  </div>
                  <div className="flex gap-3 text-[11px] tabular-nums flex-wrap">
                    {EFICIENCIA.map((e) => (
                      <span key={e.id} style={{ color: e.color }}>
                        {e.label} {Math.round((f.conteo[e.id] / n) * 100)}%
                      </span>
                    ))}
                  </div>
                  <ul className="grid gap-1 min-w-0">
                    {f.acciones.map(({ ev, ef }) => {
                      const e = EFICIENCIA.find((x) => x.id === ef)!;
                      return (
                        <li key={ev.id} className="min-w-0">
                          <Link href={"/player?id=" + ev.id} className="flex items-center gap-2 text-[11.5px] rounded-md px-2 py-1 bg-[#121218] border border-[#24242E] hover:border-[#C8FF3E]">
                            <span className="w-2 h-2 rounded-full flex-none" style={{ background: e.color }} />
                            <span className="truncate flex-1 min-w-0">
                              {ev.title} · <span className="text-[#8A8A98]">{actionLabelFor(ev)}</span>
                            </span>
                            <span className="text-[10.5px] text-[#8A8A98] tabular-nums flex-none">
                              {matchById(ev.matchId)?.label?.split(" · ")[0]} · {ev.matchClock}
                            </span>
                            <span className="text-[10.5px] font-semibold flex-none" style={{ color: e.color }}>
                              {e.label}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="card p-4 text-[11.5px] leading-relaxed text-[#a9a9b6] grid gap-1.5">
        <b className="text-[12.5px] text-[#ededf2]">Escala</b>
        {EFICIENCIA.map((e) => (
          <div key={e.id}>
            <span className="font-semibold" style={{ color: e.color }}>
              {e.label}:
            </span>{" "}
            {e.def}
          </div>
        ))}
        <div>
          <span className="font-semibold text-[#8A8A98]">{NO_HUBO}:</span> el tipo de acción no se dio en el período.
        </div>
        <p className="text-[10.5px] text-[#ffc46b] mt-1">
          Definiciones sugeridas, a confirmar con Martín (en otro informe la escala se define por la ubicación elegida en la jugada). Los partidos reales no se califican: la
          calificación la carga el E.A.; acá todo es muestra para un arquero genérico.
        </p>
      </div>
    </AppShell>
  );
}
