import Link from "next/link";
import { ClassificationNote, Limitation } from "./SpParts";

const SECTIONS = [
  { href: "/pelota-parada/piloto", title: "Piloto de video (clips propios)", text: "Muestra visual privada con 11 clips recortados (Argentina–Benín y Brentford–Chelsea), salto a −2 s antes de la ejecución, velocidad 0,5×, revisión persistida y exportación JSON." },
  { href: "/pelota-parada/ideas", title: "Ideas", text: "Repositorio de jugadas de pelota parada de los mejores equipos de las ligas top. Elegís ligas y equipos, o pedís “Sugerir equipos (IA)”, y guardás cada video clasificado." },
  { href: "/pelota-parada/propios", title: "Jugadores propios", text: "Jugadores de la Selección en sus clubes. Ej.: todas las jugadas de pelota parada de Nico Paz de los últimos partidos." },
  { href: "/pelota-parada/selecciones", title: "Otras selecciones", text: "Ejecutantes y referentes de posibles rivales, para anticipar qué hacen en pelota parada." },
  { href: "/pelota-parada/rivales", title: "Rivales", text: "Constantes (Eliminatorias CONMEBOL, ventana de 2 años) y únicos, que se activan a demanda para un rival poco habitual." },
];

export function SpHub() {
  return (
    <>
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight">Pelota parada</h1>
          <p className="text-[11.5px] text-[#8A8A98] mt-1">Ataque y defensa · ideas, seguimiento de jugadores y de rivales</p>
        </div>
        <span className="st lime">Fase 1 · videos públicos + clasificación del CT</span>
      </div>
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
