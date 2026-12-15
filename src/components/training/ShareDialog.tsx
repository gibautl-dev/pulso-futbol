"use client";

import { useCallback, useEffect, useState } from "react";
import type { KeeperLetter } from "@/lib/training/types";

const NAME_KEY = "pf_entrenamiento_revisor";

interface ShareInfo {
  id: number;
  prefix: string | null;
  created_at: string;
  created_by: string;
  expires_at: string;
  last_viewed_at: string | null;
  view_count: number;
  filter_type: "todos" | "bloque" | "tecnica" | "accion";
  filter_value: string | null;
}
interface Opt {
  value: string;
  n: number;
}
interface Options {
  total: number;
  bloques: Opt[];
  tecnicas: Opt[];
  acciones: Opt[];
}
type FType = "todos" | "bloque" | "tecnica" | "accion";
const TYPE_LABEL: Record<FType, string> = { todos: "Todos", bloque: "Bloque", tecnica: "Técnica", accion: "Acción" };

export function filterLabel(t: FType, v: string | null): string {
  return t === "todos" ? "Todos" : TYPE_LABEL[t] + " " + (v ?? "");
}

function fmt(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("es-AR", { timeZone: "America/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", hourCycle: "h23", minute: "2-digit" }) + " h";
}

/** Genera y administra los links públicos de un arquero. El link completo se muestra solo al crearlo. */
export function ShareDialog({ letter, name, onClose }: { letter: KeeperLetter; name: string; onClose: () => void }) {
  const [shares, setShares] = useState<ShareInfo[] | null>(null);
  const [by, setBy] = useState<string>(() => (typeof window !== "undefined" ? localStorage.getItem(NAME_KEY) ?? "" : ""));
  const [fresh, setFresh] = useState<{ url: string; expires: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [options, setOptions] = useState<Options | null>(null);
  const [ftype, setFtype] = useState<FType>("todos");
  const [fvalue, setFvalue] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/entrenamiento/share?options=1&keeper=" + letter, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Error " + res.status);
      setShares(json.shares as ShareInfo[]);
      if (json.options) setOptions(json.options as Options);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  }, [letter]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function create() {
    if (!by.trim()) {
      setMsg("Poné tu nombre para dejar registro de quién crea el link.");
      return;
    }
    if (ftype !== "todos" && !fvalue) {
      setMsg("Elegí qué incluir en el link.");
      return;
    }
    setBusy(true);
    setMsg(null);
    setCopied(false);
    try {
      localStorage.setItem(NAME_KEY, by.trim());
      const res = await fetch("/api/entrenamiento/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keeper: letter, created_by: by.trim(), filter_type: ftype, filter_value: ftype === "todos" ? null : fvalue }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Error " + res.status);
      setFresh({ url: json.url as string, expires: json.share.expires_at as string });
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: number) {
    if (!window.confirm("¿Revocar este link? Deja de funcionar enseguida.")) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/entrenamiento/share?id=" + id, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Error " + res.status);
      setMsg("Link revocado.");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!fresh) return;
    try {
      await navigator.clipboard.writeText(fresh.url);
      setCopied(true);
    } catch {
      setMsg("No se pudo copiar solo: seleccioná el link y copialo a mano.");
    }
  }

  const list = options ? (ftype === "bloque" ? options.bloques : ftype === "tecnica" ? options.tecnicas : ftype === "accion" ? options.acciones : []) : [];
  const willInclude = !options ? null : ftype === "todos" ? options.total : fvalue ? list.find((o) => o.value === fvalue)?.n ?? 0 : null;

  const wa = fresh
    ? "https://wa.me/?text=" + encodeURIComponent("Hola " + name + ", acá están tus ejercicios de entrenamiento con video (link privado, vence el " + new Date(fresh.expires).toLocaleDateString("es-AR", { timeZone: "America/Buenos_Aires" }) + "): " + fresh.url)
    : "#";

  return (
    <div className="fixed inset-0 z-50 bg-black/70 grid place-items-center p-3" role="dialog" aria-modal="true" aria-label={"Compartir con " + name} data-testid="share-dialog">
      <div className="card w-full max-w-[560px] max-h-[92vh] overflow-y-auto p-4 grid gap-3">
        <div className="flex items-start gap-2">
          <div>
            <h2 className="text-[16px] font-bold">Compartir con {name}</h2>
            <p className="text-[11.5px] text-[#8A8A98] mt-0.5">Link público (sin contraseña) con todos sus ejercicios y videos. Solo ve sus propios clips.</p>
          </div>
          <button className="chip ml-auto" onClick={onClose}>Cerrar</button>
        </div>

        <div className="st amb self-start">⚠ Es material confidencial: cualquiera con el link lo puede ver hasta que venza (30 días) o lo revoques.</div>

        <label className="grid gap-1 text-[11px] text-[#8A8A98]">
          Tu nombre (queda registrado)
          <input value={by} onChange={(e) => setBy(e.target.value)} maxLength={60} placeholder="Ej.: Martín" className="bg-[#0e0e12] border border-[#2a2a35] rounded-md px-2.5 py-2 text-[13px] text-[#ededf2]" />
        </label>
        <div className="grid gap-1.5" data-testid="share-filter">
          <div className="text-[11px] text-[#8A8A98]">Qué clips incluye el link</div>
          <div className="flex gap-1.5 flex-wrap">
            {(Object.keys(TYPE_LABEL) as FType[]).map((t) => (
              <button
                key={t}
                className={"chip" + (ftype === t ? " on" : "")}
                onClick={() => {
                  setFtype(t);
                  setFvalue("");
                }}
                data-testid={"share-ftype-" + t}
              >
                {TYPE_LABEL[t]}
              </button>
            ))}
          </div>
          {ftype !== "todos" && (
            <select value={fvalue} onChange={(e) => setFvalue(e.target.value)} className="bg-[#0e0e12] border border-[#2a2a35] rounded-md px-2.5 py-2 text-[13px] text-[#ededf2]" data-testid="share-fvalue">
              <option value="">{options ? "Elegí " + (ftype === "accion" ? "una acción" : ftype === "bloque" ? "un bloque" : "una técnica") + "…" : "Cargando…"}</option>
              {(options ? (ftype === "bloque" ? options.bloques : ftype === "tecnica" ? options.tecnicas : options.acciones) : []).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.value} ({o.n} {o.n === 1 ? "clip" : "clips"})
                </option>
              ))}
            </select>
          )}
          <div className="text-[12px] text-[#c9c3ff]" data-testid="share-count">
            {options ? (willInclude === null ? "Elegí un valor para ver cuántos clips incluye." : "Este link incluirá " + willInclude + " " + (willInclude === 1 ? "clip" : "clips") + " de " + options.total + ".") : "Calculando…"}
          </div>
        </div>
        <button className="cta justify-center" disabled={busy || !options} onClick={create} data-testid="share-create">
          {busy ? "Un momento…" : "Generar link nuevo"}
        </button>

        {fresh && (
          <div className="card p-3 grid gap-2 border-[#c8ff3e]" data-testid="share-fresh">
            <div className="text-[11px] text-[#8A8A98]">Link nuevo (copialo ahora: después no se puede volver a ver completo).</div>
            <input readOnly value={fresh.url} onFocus={(e) => e.currentTarget.select()} className="bg-[#0e0e12] border border-[#2a2a35] rounded-md px-2.5 py-2 text-[12px] text-[#ededf2] w-full" data-testid="share-url" />
            <div className="flex gap-2 flex-wrap">
              <button className="chip on" onClick={copy}>{copied ? "¡Copiado!" : "Copiar"}</button>
              <a className="chip" href={wa} target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>
            </div>
            <p className="text-[10.5px] text-[#6e6e7c]">«Enviar por WhatsApp» solo abre WhatsApp con el mensaje armado: lo mandás vos. Vence el {fmt(fresh.expires)}.</p>
          </div>
        )}

        {msg && <div className="text-[12px] text-[#ffc46b]" role="status">{msg}</div>}

        <div>
          <h3 className="text-[13px] font-semibold mb-1.5">Links activos de {name}</h3>
          {!shares ? (
            <p className="text-[12px] text-[#8A8A98]">Cargando…</p>
          ) : shares.length === 0 ? (
            <p className="text-[12px] text-[#6e6e7c]">No hay links activos.</p>
          ) : (
            <ul className="grid gap-2" data-testid="share-list">
              {shares.map((s) => (
                <li key={s.id} className="border border-[#24242e] rounded-md p-2.5 flex items-center gap-2 flex-wrap text-[11.5px]">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold tabular-nums">…/arquero/{s.prefix ?? "·····"}… <span className="font-normal text-[#8A8A98]">· creado por {s.created_by}</span></div>
                    <div><span className="st lav" data-testid="share-filter-label">{filterLabel(s.filter_type, s.filter_value)}</span></div>
                    <div className="text-[#8A8A98]">Creado {fmt(s.created_at)} · vence {fmt(s.expires_at)}</div>
                    <div className="text-[#8A8A98]">{s.view_count} {s.view_count === 1 ? "apertura" : "aperturas"}{s.last_viewed_at ? " · última " + fmt(s.last_viewed_at) : ""}</div>
                  </div>
                  <button className="chip" disabled={busy} onClick={() => revoke(s.id)} data-testid="share-revoke">Revocar</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
