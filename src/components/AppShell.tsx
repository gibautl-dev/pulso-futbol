import Link from "next/link";
import { ActiveMark } from "./ActiveMark";
import { ThemeToggle } from "./ThemeToggle";
import { SideActiveScroll } from "./SideActiveScroll";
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

type NavItem = {
  href: string;
  label: string;
  icon: () => React.ReactNode;
  match: (p: string) => boolean;
  sub?: boolean;
};

const ARQUEROS: NavItem[] = [
  { href: "/clips", label: "Video · análisis", icon: IconVideo, match: (p: string) => p === "/" || p.startsWith("/clips") || p.startsWith("/player") },
  { href: "/perfil?id=gk-dibu", label: "Perfil del arquero", icon: IconDatos, match: (p: string) => p.startsWith("/perfil") },
  { href: "/informe", label: "Comportamiento técnico", icon: IconDatos, match: (p: string) => p.startsWith("/informe") },
  { href: "/comparador", label: "Comparador", icon: IconComparador, match: (p: string) => p.startsWith("/comparador") },
  { href: "/plantel", label: "Plantel y citación (muestra)", icon: IconPlantel, match: (p: string) => p.startsWith("/plantel") },
  { href: "/rivales", label: "Análisis del rival (muestra)", icon: IconRivales, match: (p: string) => p.startsWith("/rivales") },
];

const ENTRENAMIENTO: NavItem[] = [
  { href: "/entrenamiento", label: "Resumen", icon: IconEntrenamiento, match: (p: string) => p === "/entrenamiento", sub: true },
  { href: "/entrenamiento/revision", label: "Revisión de acciones", icon: IconEntrenamiento, match: (p: string) => p.startsWith("/entrenamiento/revision"), sub: true },
  { href: "/entrenamiento/arqueros", label: "Videoteca por arquero", icon: IconEntrenamiento, match: (p: string) => p.startsWith("/entrenamiento/arqueros"), sub: true },
];

const PELOTA_PARADA: NavItem[] = [
  { href: "/pelota-parada", label: "Resumen", icon: IconPelotaParada, match: (p: string) => p === "/pelota-parada" },
  { href: "/pelota-parada/piloto", label: "Piloto de video", icon: IconVideo, match: (p: string) => p.startsWith("/pelota-parada/piloto") },
  { href: "/pelota-parada/ideas", label: "Ideas (Córners + Armador de sesión)", icon: IconPelotaParada, match: (p: string) => p.startsWith("/pelota-parada/ideas") },
  { href: "/pelota-parada/propios", label: "Jugadores propios", icon: IconPlantel, match: (p: string) => p.startsWith("/pelota-parada/propios") },
  { href: "/pelota-parada/selecciones", label: "Otras selecciones", icon: IconPelotaParada, match: (p: string) => p.startsWith("/pelota-parada/selecciones") },
  { href: "/pelota-parada/rivales", label: "Rivales", icon: IconRivales, match: (p: string) => p.startsWith("/pelota-parada/rivales") },
];

const IA: NavItem = { href: "/ia", label: "Preguntale a Pulso Fútbol", icon: IconIA, match: (p: string) => p.startsWith("/ia") };

type ModuleKey = "arq" | "pp" | "ia";

function moduleOf(path: string): ModuleKey {
  if (path.startsWith("/pelota-parada")) return "pp";
  if (path.startsWith("/ia")) return "ia";
  return "arq";
}

const MODULE_LABEL: Record<ModuleKey, string> = { arq: "Arqueros", pp: "Pelota parada", ia: "Asistente IA" };

function IconGuante() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M7 21h9a3 3 0 0 0 3-3v-6.5a2 2 0 0 0-4 0V7a2 2 0 0 0-4 0v3.5V5a2 2 0 0 0-4 0v7.2l-1.3-1.6a1.8 1.8 0 0 0-2.8 2.2L7 17.5z" />
    </svg>
  );
}

function NavLink({ item, path }: { item: NavItem; path: string }) {
  const on = item.match(path);
  return (
    <Link
      href={item.href}
      className={`nav-item${on ? " on" : ""}${item.sub ? " nav-sub" : ""}`}
      aria-current={on ? "page" : undefined}
    >
      <item.icon />
      <span>{item.label}</span>
    </Link>
  );
}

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
  const mod = moduleOf(path);
  const crumbSection = crumb === crumbCurrent || crumb === MODULE_LABEL[mod] ? null : crumb;
  const trainingActive = path.startsWith("/entrenamiento");

  return (
    <div className="win" data-module={mod}>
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
        <nav className="mod-switch" aria-label="Módulos principales" data-testid="module-switch">
          <Link
            href="/clips"
            className={`mod-switch-btn mod-arq${mod === "arq" ? " on" : ""}`}
            aria-current={mod === "arq" ? "true" : undefined}
            data-testid="module-arqueros"
          >
            <IconGuante />
            <span>Arqueros</span>
          </Link>
          <Link
            href="/pelota-parada"
            className={`mod-switch-btn mod-pp${mod === "pp" ? " on" : ""}`}
            aria-current={mod === "pp" ? "true" : undefined}
            data-testid="module-pelota-parada"
          >
            <IconPelotaParada />
            <span>Pelota parada</span>
          </Link>
        </nav>
        <div className="crumb" data-testid="crumb">
          / <span className={`crumb-mod crumb-mod-${mod}`}>{MODULE_LABEL[mod]}</span>
          {crumbSection ? <> / {crumbSection}</> : null} / <b>{crumbCurrent}</b>
        </div>
        <div className="pill-proto">{pill}</div>
        <ThemeToggle />
        <div className="av" title="Cuerpo técnico">
          CT
        </div>
      </header>
      <div className="body">
        <aside className="side side-modules">
          <section className={`nav-mod nav-mod-arq${mod === "arq" ? " active" : ""}`} aria-label="Módulo Arqueros" data-testid="nav-arqueros">
            <Link href="/clips" className="nav-mod-head">
              <span className="nav-mod-ico">
                <IconGuante />
              </span>
              <span className="nav-mod-title">Arqueros</span>
              {mod === "arq" ? <span className="nav-mod-badge">Módulo actual</span> : null}
            </Link>
            <div className="nav-mod-list">
              {ARQUEROS.map((item) => (
                <NavLink key={item.href} item={item} path={path} />
              ))}
              <div className={`nav-subsec${trainingActive ? " active" : ""}`}>
                <h6 className="nav-subsec-title">
                  <IconEntrenamiento />
                  Entrenamiento
                </h6>
                {ENTRENAMIENTO.map((item) => (
                  <NavLink key={item.href} item={item} path={path} />
                ))}
              </div>
            </div>
          </section>

          <section className={`nav-mod nav-mod-pp${mod === "pp" ? " active" : ""}`} aria-label="Módulo Pelota parada" data-testid="nav-pelota-parada">
            <Link href="/pelota-parada" className="nav-mod-head">
              <span className="nav-mod-ico">
                <IconPelotaParada />
              </span>
              <span className="nav-mod-title">Pelota parada</span>
              {mod === "pp" ? <span className="nav-mod-badge">Módulo actual</span> : null}
            </Link>
            <div className="nav-mod-list">
              {PELOTA_PARADA.map((item) => (
                <NavLink key={item.href} item={item} path={path} />
              ))}
            </div>
          </section>

          <section className={`nav-mod nav-mod-ia${mod === "ia" ? " active" : ""}`} aria-label="Asistente IA" data-testid="nav-ia">
            <div className="nav-mod-list">
              <NavLink item={IA} path={path} />
              <p className="nav-ia-note">Cruza ambos módulos: Arqueros + Pelota parada</p>
            </div>
          </section>

          <SideActiveScroll path={path} />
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
