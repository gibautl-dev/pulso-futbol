import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { InformeTecnicoBoard } from "@/components/InformeTecnicoBoard";
import { SAMPLE_LABEL } from "@/data/sample-extra";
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

      <InformeTecnicoBoard
        key={id + (partido ?? "")}
        playerId={id}
        playerName={player.displayName}
        partidoLabel={partido ? (matchById(partido)?.label ?? partido) : "todos los partidos de la muestra"}
        bloques={filas.map((f) => {
          const acts = [...new Set(f.acciones.map((a) => a.ev.action))];
          const q = new URLSearchParams({ players: id });
          if (acts.length) q.set("actions", acts.join(","));
          if (partido) q.set("match", partido);
          return { ...f, clipsHref: "/clips?" + q.toString() };
        })}
        eficiencia={EFICIENCIA}
        noHubo={NO_HUBO}
        matchLabels={Object.fromEntries([...new Set(events.map((e) => e.matchId))].map((m) => [m, matchById(m)?.label ?? m]))}
      />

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
