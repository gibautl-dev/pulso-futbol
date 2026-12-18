import Link from "next/link";
import {
  pilotDeepLink,
  pilotThumbUrl,
  resolveTacticalSeries,
  type PilotEvent,
  type PilotMatch,
  type PilotSeriesRow,
} from "@/lib/pelota-parada/piloto-domain";
import { ClassificationNote, Limitation } from "./SpParts";

const SECTIONS = [
  { href: "/pelota-parada/piloto", title: "Piloto de video (clips propios)", text: "Visor privado con clips recortados, miniaturas reales, accesos a Preparación / Ejecución / Resolución, series tácticas, revisión persistida y exportación JSON." },
  { href: "/pelota-parada/ideas", title: "Ideas", text: "Video verificado de clubes (Brentford–Chelsea) + repositorio de ligas top con sugerencias curadas y búsqueda pública." },
  { href: "/pelota-parada/propios", title: "Jugadores propios", text: "Video verificado de la Selección Argentina (ejecución y defensa) + seguimiento de jugadores de la Selección en sus clubes." },
  { href: "/pelota-parada/selecciones", title: "Otras selecciones", text: "Video verificado de selecciones rivales + ejecutantes y referentes de posibles rivales." },
  { href: "/pelota-parada/rivales", title: "Rivales", text: "Separación entre Video verificado (privado, solo selecciones) y Búsqueda pública (YouTube) para rivales constantes CONMEBOL y rivales únicos." },
];

export function SpHub({
  pilotMatches = [],
  pilotEvents = [],
  pilotSeries = [],
  wyscoutTotal = 0,
  wyscoutCounts = {},
}: {
  pilotMatches?: PilotMatch[];
  pilotEvents?: PilotEvent[];
  pilotSeries?: PilotSeriesRow[];
  wyscoutTotal?: number;
  wyscoutCounts?: Record<string, number>;
}) {
  const seleccionEvents = pilotEvents.filter((e) => e.ambito === "seleccion");
  const clubEvents = pilotEvents.filter((e) => e.ambito === "club");
  const series = resolveTacticalSeries(pilotEvents, pilotSeries);

  return (
    <>
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Pelota parada</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">Ataque y defensa · video verificado privado, series tácticas y seguimiento</p>
        </div>
        <span className="st lime">
          {pilotEvents.length} jugadas verificadas · {pilotMatches.length} partidos
        </span>
      </div>

      {/* Resumen de jugadas verificadas separando Selecciones vs Clubes */}
      {pilotEvents.length > 0 && (
        <section className="card p-4 flex flex-col gap-3" data-testid="sp-hub-verified">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-[14px] font-bold text-[#ffffff]">Video verificado cargado (acceso privado)</h3>
              <p className="text-[11.5px] text-[#8A8A98]">
                Muestra parcial de {pilotMatches.length} partidos pendiente de validación técnica del cuerpo técnico · sin mezclar selecciones con clubes
              </p>
            </div>
            <Link href="/pelota-parada/piloto" className="text-[12px] text-[#c8ff3e] font-semibold hover:underline">
              Abrir visor completo ({pilotEvents.length}) →
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#2a2a38] bg-[#0e0e12] p-3 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#c8ff3e]">Selecciones</span>
                <span className="text-[11px] font-mono text-[#ededf2]">{seleccionEvents.length} jugadas</span>
              </div>
              <p className="text-[11.5px] text-[#B8B8C6]">
                Argentina–Benín ({seleccionEvents.filter((e) => e.equipo_ejecutante === "Argentina").length} ejecución Argentina ·{" "}
                {seleccionEvents.filter((e) => e.equipo_ejecutante !== "Argentina").length} defensa Argentina / ejecución Benín)
              </p>
              <div className="flex gap-3 pt-1 text-[11px]">
                <Link href="/pelota-parada/propios" className="text-[#c9c3ff] underline">Ver en Propios</Link>
                <Link href="/pelota-parada/selecciones" className="text-[#c9c3ff] underline">Ver en Otras selecciones</Link>
                <Link href="/pelota-parada/rivales?e=Paraguay" className="text-[#c9c3ff] underline">Rivales (Paraguay)</Link>
              </div>
            </div>

            <div className="rounded-lg border border-[#2a2a38] bg-[#0e0e12] p-3 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#c9c3ff]">Clubes</span>
                <span className="text-[11px] font-mono text-[#ededf2]">{clubEvents.length} jugadas</span>
              </div>
              <p className="text-[11.5px] text-[#B8B8C6]">
                Brentford–Chelsea ({clubEvents.filter((e) => e.equipo_ejecutante === "Chelsea").length} ejecución Chelsea ·{" "}
                {clubEvents.filter((e) => e.equipo_ejecutante === "Brentford").length} ejecución Brentford)
              </p>
              <div className="flex gap-3 pt-1 text-[11px]">
                <Link href="/pelota-parada/ideas" className="text-[#c9c3ff] underline">Ver en Ideas (Clubes)</Link>
                <Link href={pilotDeepLink({ ref: "Chelsea" })} className="text-[#c9c3ff] underline">Abrir Chelsea en visor</Link>
              </div>
            </div>
          </div>

          {/* Series de comparación por problema táctico (con preguntas y miniaturas reales) */}
          {series.length > 0 && (
            <div className="flex flex-col gap-2 pt-2 border-t border-[#22222c]" data-testid="sp-hub-series">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-[12.5px] font-bold text-[#ededf2]">
                  Series de comparación por problema táctico ({series.length})
                </h4>
                <span className="text-[11px] text-[#8A8A98]">Clic para abrir la serie en el visor</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {series.map((s) => {
                  const first = s.events[0];
                  return (
                    <Link
                      key={s.id}
                      href={pilotDeepLink({ series: s.id, play: first?.event_code, ref: s.defaultReferenceTeam })}
                      data-testid={`hub-series-${s.id}`}
                      className="rounded-lg border border-[#262634] bg-[#0e0e12] hover:border-[#c8ff3e66] overflow-hidden flex flex-col transition-colors"
                    >
                      <div className="grid grid-cols-2 gap-0.5 bg-black h-24 overflow-hidden">
                        {s.events.slice(0, 2).map((ev) => (
                          <div key={ev.event_code} className="relative h-full overflow-hidden">
                            <img
                              src={pilotThumbUrl(ev.event_code)}
                              alt={`${ev.event_code} · ${ev.titulo}`}
                              loading="lazy"
                              data-testid={`hub-thumb-${ev.event_code}`}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-1 left-1 text-[9.5px] font-mono font-bold px-1 rounded bg-[#0b0b10cc] text-[#c8ff3e]">
                              {ev.event_code}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="p-2.5 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[12px] font-bold text-[#ffffff] truncate">{s.title}</span>
                          <span className="text-[10px] font-mono text-[#c8ff3e] shrink-0">
                            {s.eventCodes.join("·")}
                          </span>
                        </div>
                        {s.pregunta && (
                          <p className="text-[11px] text-[#C4C4CF] line-clamp-2">{s.pregunta}</p>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {wyscoutTotal > 0 && (
        <section className="card p-4 flex flex-col gap-2" data-testid="sp-hub-wyscout">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[14px] font-bold text-[#ffffff]">Índice Wyscout observado (sin MP4 exportados)</h3>
              <span className="st">{wyscoutTotal} referencias · almacenamiento privado</span>
            </div>
            <Link href="/pelota-parada/rivales#indice-wyscout" className="text-[12px] text-[#c8ff3e] font-semibold hover:underline">
              Abrir índice en Rivales →
            </Link>
          </div>
          <p className="text-[11.5px] text-[#B8B8C6]">
            Separado de los {pilotEvents.length} clips privados y de la búsqueda pública (YouTube). Muestra de seguimiento:{" "}
            {Object.entries(wyscoutCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([k, v]) => `${k} (${v})`)
              .join(" · ")}. Etiquetas observadas sin validar tácticamente; no computar tendencias.
          </p>
        </section>
      )}

      <ClassificationNote />
      <div className="grid gap-3.5 sm:grid-cols-2">
        {SECTIONS.map((s) => (
          <Link key={s.href} href={s.href} className="card p-4 flex flex-col gap-1.5 hover:border-[#c8ff3e66]" data-testid={"sp-hub-" + s.title}>
            <h4 className="text-[14px] font-bold">{s.title} →</h4>
            <p className="text-[12px] text-[#C4C4CF]">{s.text}</p>
          </Link>
        ))}
      </div>
      <div className="card p-4 flex flex-col gap-2">
        <h4 className="text-[13px] font-bold">Ya en la demo</h4>
        <ul className="text-[12px] text-[#C4C4CF] list-disc pl-5 flex flex-col gap-1">
          <li><Link className="text-[#c9c3ff] underline" href="/clips?category=pelota_parada">Partido real Argentina–Benín: mapas de penales y tiros libres con clips</Link></li>
          <li><Link className="text-[#c9c3ff] underline" href="/rivales">Análisis del rival (datos de muestra): cómo se ve la pelota parada con un feed de eventos</Link></li>
        </ul>
      </div>
      <Limitation />
      <p className="text-[11px] text-[#6E6E7C]">Las sugerencias son orientativas: el criterio final siempre es del cuerpo técnico.</p>
    </>
  );
}
