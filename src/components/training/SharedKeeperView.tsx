"use client";

// Vista pública (por link) de un arquero: sus ejercicios con video. Sin navegación al resto de la app.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface Clip {
  id: string;
  camara: string;
  tiempo: string;
  segundo: number;
  tecnica: string;
  variante: string | null;
  bloque: string;
  ejercicio: string;
  descripcion: string;
  restricciones: string[];
  confirmado: boolean;
  lado: "izquierda" | "derecha" | null;
  clip_url: string | null;
  thumb_url: string | null;
}
interface Data {
  nombre: string;
  total: number;
  linkVenceEl: string;
  urlsVencenEn: number;
  filtro: { tipo: "bloque" | "tecnica" | "accion"; valor: string } | null;
  clips: Clip[];
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("es-AR", { timeZone: "America/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric" });
}

export function SharedKeeperView({ token }: { token: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState(false);
  const [tecnica, setTecnica] = useState("todas");
  const [openId, setOpenId] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const first = useRef(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/arquero/" + encodeURIComponent(token) + (first.current ? "" : "?r=1"), { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 404) setFatal(true);
        throw new Error(json?.error || "No se pudieron cargar los ejercicios.");
      }
      first.current = false;
      setData(json as Data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [token]);

  useEffect(() => {
    const t0 = setTimeout(load, 0);
    // los links de los videos duran ~1 h: se renuevan cada 25 min
    const t = setInterval(load, 25 * 60 * 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, [load]);

  const clips = useMemo(() => data?.clips ?? [], [data]);
  const tecnicas = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of clips) m.set(c.tecnica, (m.get(c.tecnica) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"));
  }, [clips]);
  const shown = useMemo(() => clips.filter((c) => tecnica === "todas" || c.tecnica === tecnica), [clips, tecnica]);
  const groups = useMemo(() => {
    const m = new Map<string, Clip[]>();
    for (const c of shown) m.set(c.tecnica, [...(m.get(c.tecnica) ?? []), c]);
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "es"));
  }, [shown]);

  const idx = openId ? shown.findIndex((c) => c.id === openId) : -1;
  const cur = idx >= 0 ? shown[idx] : null;

  const step = useCallback(
    (d: number) => {
      if (idx < 0 || !shown.length) return;
      setOpenId(shown[(idx + d + shown.length) % shown.length].id);
    },
    [idx, shown],
  );

  useEffect(() => {
    if (!cur) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [cur, step]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = slow ? 0.5 : 1;
  }, [slow, cur?.clip_url]);

  if (fatal) {
    return (
      <Shell>
        <div className="card p-5 mt-6" data-testid="share-unavailable">
          <h1 className="text-[18px] font-bold">Este link no está disponible</h1>
          <p className="text-[13px] text-[#a9a9b6] mt-2">Puede haber vencido o haber sido desactivado. Pedile uno nuevo a tu cuerpo técnico.</p>
        </div>
      </Shell>
    );
  }
  if (!data) {
    return (
      <Shell>
        <p className="text-sm text-[#8A8A98] mt-6" data-testid="share-loading">
          {error ?? "Cargando tus ejercicios…"}
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <header className="mt-5">
        <div className="text-[11px] uppercase tracking-wider text-[#8A8A98]">Tus ejercicios de entrenamiento</div>
        <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-tight leading-tight" data-testid="share-name">{data.nombre}</h1>
        <div className="flex gap-2 mt-2 flex-wrap items-center">
          {data.filtro && (
            <span className="st lav" data-testid="share-filtro">
              {({ bloque: "Bloque", tecnica: "Técnica", accion: "Acción" } as const)[data.filtro.tipo]}: {data.filtro.valor}
            </span>
          )}
          <span className="st lime">{data.total} {data.total === 1 ? "clip" : "clips"}</span>
          <span className="text-[11.5px] text-[#8A8A98]">Link activo hasta el {fmtDate(data.linkVenceEl)}</span>
        </div>
        <p className="text-[12px] text-[#a9a9b6] mt-3 leading-relaxed">
          Tocá un clip para verlo en loop, con cámara lenta. Es material de entrenamiento confidencial de la Selección: no lo reenvíes ni lo publiques.
        </p>
      </header>

      {error && <div className="st amb mt-3 self-start">⚠ {error}</div>}

      {data.total === 0 ? (
        <div className="card p-5 mt-5 text-[13px] text-[#a9a9b6]">Todavía no hay ejercicios clasificados a tu nombre. Volvé a abrir este link más adelante.</div>
      ) : (
        <>
          <nav className={"-mx-4 px-4 mt-5 gap-2 overflow-x-auto pb-1 " + (tecnicas.length < 2 ? "hidden" : "flex")} aria-label="Filtrar por técnica">
            <button className={"chip shrink-0" + (tecnica === "todas" ? " on" : "")} onClick={() => setTecnica("todas")}>
              Todas ({clips.length})
            </button>
            {tecnicas.map(([t, n]) => (
              <button key={t} className={"chip shrink-0" + (tecnica === t ? " on" : "")} onClick={() => setTecnica(t)}>
                {t} ({n})
              </button>
            ))}
          </nav>

          <div className="mt-4 grid gap-6" data-testid="share-groups">
            {groups.map(([t, items]) => (
              <section key={t}>
                <h2 className="text-[15px] font-bold mb-2">
                  {t} <span className="text-[11.5px] font-normal text-[#8A8A98]">· {items.length}</span>
                </h2>
                <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3">
                  {items.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setOpenId(c.id)}
                      className="card overflow-hidden text-left active:border-[#c8ff3e] hover:border-[#c8ff3e] transition"
                      data-testid="share-clip"
                      aria-label={"Ver clip: " + t + (c.variante ? " " + c.variante : "") + ", " + c.camara + ", " + c.tiempo}
                    >
                      <div className="relative aspect-video bg-black">
                        {c.thumb_url && <img src={c.thumb_url} alt="" loading="lazy" className="w-full h-full object-cover" />}
                        <span className="absolute bottom-1 left-1 text-[10px] bg-black/70 px-1 rounded tabular-nums">{c.camara} · {c.tiempo}</span>
                        <span className="absolute inset-0 grid place-items-center">
                          <span className="w-9 h-9 rounded-full bg-[#c8ff3e]/90 text-[#0e0e12] grid place-items-center text-[14px] font-bold">▶</span>
                        </span>
                      </div>
                      <div className="p-2">
                        <div className="text-[11.5px] font-semibold leading-tight truncate">{c.variante ?? c.descripcion ?? t}</div>
                        <div className="text-[10.5px] text-[#8A8A98] leading-tight truncate">{c.ejercicio}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
          <p className="text-[10.5px] text-[#6e6e7c] mt-6 leading-relaxed">
            Las técnicas son las del Departamento de Arqueros/as. Las marcadas «sugerida» las propuso la app y el cuerpo técnico puede ajustarlas: la última palabra es siempre del cuerpo técnico.
          </p>
        </>
      )}

      {cur && (
        <div className="fixed inset-0 z-50 bg-[#0e0e12]/95 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Reproductor de clip" data-testid="share-player">
          <div className="mx-auto max-w-3xl p-3 sm:p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[12px] text-[#8A8A98] tabular-nums">{idx + 1} / {shown.length}</span>
              <button className="chip ml-auto" onClick={() => setOpenId(null)} data-testid="share-close">Cerrar ✕</button>
            </div>
            <div className="relative bg-black aspect-video rounded-lg overflow-hidden">
              {cur.clip_url ? (
                <video
                  ref={videoRef}
                  key={cur.clip_url}
                  src={cur.clip_url}
                  poster={cur.thumb_url ?? undefined}
                  autoPlay
                  muted
                  loop
                  playsInline
                  controls
                  preload="auto"
                  className="w-full h-full object-contain"
                  data-testid="share-video"
                  onLoadedMetadata={(e) => (e.currentTarget.playbackRate = slow ? 0.5 : 1)}
                />
              ) : (
                <div className="absolute inset-0 grid place-items-center text-[#8A8A98] text-sm">Clip no disponible</div>
              )}
              {cur.lado && (
                <div
                  className="absolute top-0 bottom-0 w-1/2 pointer-events-none"
                  style={{ [cur.lado === "izquierda" ? "left" : "right"]: 0, boxShadow: "inset 0 0 0 3px rgba(200,255,62,.85)" }}
                >
                  <span className="absolute top-2 left-2 text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#c8ff3e] text-[#0e0e12]">Mirá la {cur.lado} de la imagen</span>
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 mt-2.5">
              <button className="chip justify-center py-2.5" onClick={() => step(-1)}>← Anterior</button>
              <button className={"chip justify-center py-2.5" + (slow ? " on" : "")} onClick={() => setSlow((s) => !s)} aria-pressed={slow}>
                Cámara lenta
              </button>
              <button className="chip justify-center py-2.5" onClick={() => step(1)}>Siguiente →</button>
            </div>
            <div className="card p-3.5 mt-3 grid gap-2 text-[12.5px]">
              <div className="flex gap-2 flex-wrap items-center">
                <span className="text-[15px] font-bold">{cur.tecnica}{cur.variante ? " · " + cur.variante : ""}</span>
                {!cur.confirmado && <span className="st amb">sugerida</span>}
              </div>
              {cur.descripcion && <Meta label="Acción" value={cur.descripcion} />}
              <Meta label="Ejercicio" value={cur.ejercicio} />
              <Meta label="Bloque" value={cur.bloque} />
              {cur.restricciones.length > 0 && <Meta label="Restricciones" value={cur.restricciones.join(" · ")} />}
              <Meta label="Cámara y momento" value={cur.camara + " · " + cur.tiempo + " del video original"} />
              <p className="text-[10.5px] text-[#6e6e7c]">Repetición automática · tocá «Cámara lenta» para verlo a 0,5×.</p>
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#0e0e12] text-[#ededf2]">
      <div className="mx-auto max-w-3xl px-4 pb-12 pt-4 flex flex-col">
        <div className="flex items-center gap-2 text-[12px] text-[#8A8A98]">
          <span className="logo-dot inline-block w-[18px] h-[18px] rounded-md" style={{ background: "linear-gradient(135deg, var(--lime), var(--lavender))" }} aria-hidden />
          <b className="text-[#ededf2] font-semibold">Pulso Fútbol</b>
          <span>· Departamento de Arqueros/as</span>
        </div>
        {children}
      </div>
    </main>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10.5px] uppercase tracking-wide text-[#8A8A98]">{label}</div>
      <div>{value}</div>
    </div>
  );
}
