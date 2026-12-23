import Link from "next/link";
import { ActiveMark } from "./ActiveMark";
import { ThemeToggle } from "./ThemeToggle";
import {
  IconComparador,
  IconDatos,
  IconEntrenamiento,
  IconIA,
  IconPelotaParada,
  IconPlantel,
  IconRivales,
  IconVideo,
} from "./Icons";

const NAV = [
  { href: "/clips", label: "Video · análisis", icon: IconVideo, match: (p: string) => p === "/" || p.startsWith("/clips") || p.startsWith("/player") },
  { href: "/perfil?id=gk-dibu", label: "Perfil del arquero", icon: IconDatos, match: (p: string) => p.startsWith("/perfil") },
  { href: "/informe", label: "Comportamiento técnico", icon: IconDatos, match: (p: string) => p.startsWith("/informe") },
  { href: "/comparador", label: "Comparador", icon: IconComparador, match: (p: string) => p.startsWith("/comparador") },
  { href: "/ia", label: "Preguntale a Pulso Fútbol", icon: IconIA, match: (p: string) => p.startsWith("/ia") },
  { href: "/plantel", label: "Plantel y citación (muestra)", icon: IconPlantel, match: (p: string) => p.startsWith("/plantel") },
  { href: "/rivales", label: "Análisis del rival (muestra)", icon: IconRivales, match: (p: string) => p.startsWith("/rivales") },
  { href: "/pelota-parada", label: "Pelota parada", icon: IconPelotaParada, match: (p: string) => p === "/pelota-parada" },
  { href: "/pelota-parada/piloto", label: "Piloto de video", icon: IconPelotaParada, match: (p: string) => p.startsWith("/pelota-parada/piloto"), sub: true },
  { href: "/pelota-parada/ideas", label: "Ideas", icon: IconPelotaParada, match: (p: string) => p.startsWith("/pelota-parada/ideas"), sub: true },
  { href: "/pelota-parada/propios", label: "Jugadores propios", icon: IconPelotaParada, match: (p: string) => p.startsWith("/pelota-parada/propios"), sub: true },
  { href: "/pelota-parada/selecciones", label: "Otras selecciones", icon: IconPelotaParada, match: (p: string) => p.startsWith("/pelota-parada/selecciones"), sub: true },
  { href: "/pelota-parada/rivales", label: "Rivales", icon: IconPelotaParada, match: (p: string) => p.startsWith("/pelota-parada/rivales"), sub: true },
  { href: "/entrenamiento", label: "Entrenamiento", icon: IconEntrenamiento, match: (p: string) => p === "/entrenamiento" },
  { href: "/entrenamiento/revision", label: "Revisión de acciones", icon: IconEntrenamiento, match: (p: string) => p.startsWith("/entrenamiento/revision"), sub: true },
  { href: "/entrenamiento/arqueros", label: "Videoteca por arquero", icon: IconEntrenamiento, match: (p: string) => p.startsWith("/entrenamiento/arqueros"), sub: true },
];

export function AppShell({
  crumb,
  crumbCurrent,
  path,
  variant: _variant = "side",
  pill = "Prototipo · 2 partidos reales + muestra",
  children,
}: {
  crumb: string;
  crumbCurrent: string;
  path: string;
  variant?: "side" | "rail";
  pill?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="win">
      <header className="top">
        <div className="dots" aria-hidden>
          <i />
          <i />
          <i />
        </div>
        <Link href="/" className="brand">
          <div className="logo" />
          <span className="brand-lockup">
            <span className="brand-name">Pulso Fútbol</span>
            <span className="brand-by">
              <ActiveMark height={12} />
              by Active
            </span>
          </span>
        </Link>
        <div className="crumb">
          / {crumb} / <b>{crumbCurrent}</b>
        </div>
        <div className="pill-proto">{pill}</div>
        <ThemeToggle />
        <div className="av" title="Cuerpo técnico">
          CT
        </div>
      </header>
      <div className="body">
        <aside className="side">
          <h6>MENÚ</h6>
          {NAV.map((item) => {
            const on = item.match(path);
            return (
              <Link key={item.label} href={item.href} className={`nav-item${on ? " on" : ""}${"sub" in item && item.sub ? " nav-sub" : ""}`}>
                <item.icon />
                {item.label}
              </Link>
            );
          })}
          <div className="side-brand">
            <ActiveMark height={22} />
            <span>ACTIVE MARKETING</span>
          </div>
        </aside>
        <div className="main">{children}</div>
      </div>
      <footer className="foot">
        <ActiveMark height={16} />
        <span>Pulso Fútbol · by Active Marketing</span>
      </footer>
    </div>
  );
}
