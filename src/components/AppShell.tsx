import Link from "next/link";
import { ActiveMark } from "./ActiveMark";
import {
  IconComparador,
  IconDatos,
  IconIA,
  IconPlantel,
  IconRivales,
  IconVideo,
} from "./Icons";

const NAV = [
  { href: "/plantel", label: "Plantel", icon: IconPlantel, match: (p: string) => p.startsWith("/plantel") },
  { href: "/clips", label: "Video etiquetado", icon: IconVideo, match: (p: string) => p === "/" || p.startsWith("/clips") || p.startsWith("/player") },
  { href: "/perfil?id=gk-dibu", label: "Datos y carga", icon: IconDatos, match: (p: string) => p.startsWith("/perfil") },
  { href: "/comparador", label: "Comparador", icon: IconComparador, match: (p: string) => p.startsWith("/comparador") },
  { href: "/rivales", label: "Rivales", icon: IconRivales, match: (p: string) => p.startsWith("/rivales") },
  { href: "/ia", label: "Asistente IA", icon: IconIA, match: (p: string) => p.startsWith("/ia") },
];

export function AppShell({
  crumb,
  crumbCurrent,
  path,
  variant = "side",
  children,
}: {
  crumb: string;
  crumbCurrent: string;
  path: string;
  variant?: "side" | "rail";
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
        <div className="pill-proto">Prototipo · Partido real Brentford vs Chelsea + muestra</div>
        <div className="av" title="Cuerpo técnico">
          CT
        </div>
      </header>
      <div className="body">
        {variant === "side" ? (
          <aside className="side">
            <h6>MENÚ</h6>
            {NAV.map((item) => {
              const on = item.match(path);
              return (
                <Link key={item.label} href={item.href} className={`nav-item${on ? " on" : ""}`}>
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
        ) : (
          <aside className="rail">
            {NAV.map((item) => {
              const on = item.match(path);
              return (
                <Link key={item.label} href={item.href} className={on ? "on" : ""} title={item.label}>
                  <item.icon />
                </Link>
              );
            })}
            <div className="rail-brand" title="Active Marketing">
              <ActiveMark height={20} />
            </div>
          </aside>
        )}
        <div className="main">{children}</div>
      </div>
      <footer className="foot">
        <ActiveMark height={16} />
        <span>Pulso Fútbol · by Active Marketing</span>
      </footer>
    </div>
  );
}
