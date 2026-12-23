"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { SAMPLE_LABEL } from "@/data/sample-extra";
import { ACTION_SHORT } from "@/lib/catalog";
import { FAMILIAS, familiaDe, type FamiliaId } from "@/lib/familias";
import { events, matchById, originalTimecode } from "@/lib/fixture";
import type { EventClip } from "@/lib/types";

/* ---------- Observaciones locales del entrenador de arqueros (solo en este navegador) ---------- */
const noteListeners = new Set<() => void>();
function subscribeNotes(cb: () => void) {
  noteListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    noteListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function readNote(key: string) {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
export function useLocalNote(key: string): [string, (v: string) => void] {
  const stored = useSyncExternalStore(
    subscribeNotes,
    () => readNote(key),
    () => "",
  );
  const [draft, setDraft] = useState<{ key: string; value: string } | null>(null);
  const value = draft && draft.key === key ? draft.value : stored;
  function update(v: string) {
    setDraft({ key, value: v });
    try {
      window.localStorage.setItem(key, v);
    } catch {
      /* almacenamiento local no disponible */
    }
    noteListeners.forEach((cb) => cb());
  }
  return [value, update];
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

export const BTN_GHOST =
  "px-3 py-2 rounded-lg text-[12px] font-semibold border border-[#38384C] bg-[#222230] text-white hover:border-[#C8FF3E] transition-colors";

export function printCss(prefix: string) {
  return [
    "." + prefix + "-print-only { display: none; }",
    "@media print {",
    "  body { background: #fff !important; }",
    "  body *:not(:has(." + prefix + "-print-only)):not(." + prefix + "-print-only):not(." + prefix + "-print-only *) { display: none !important; }",
    "  ." + prefix + "-root ." + prefix + "-print-only, ." + prefix + "-root ." + prefix + "-print-only * { visibility: visible !important; }",
    "  ." + prefix + "-root ." + prefix + "-print-only { display: block !important; position: absolute; left: 0; top: 0; width: 100%; color: #111 !important; font-size: 10.5pt; white-space: pre-wrap; }",
    "}",
  ].join("\n");
}

/* ---------- Filtro rápido por familia de acción ---------- */
export type FamiliaSel = FamiliaId | "todas";

export function playerClips(playerId: string): EventClip[] {
  return events
    .filter((e) => e.playerId === playerId)
    .sort((a, b) => (matchById(a.matchId)?.sequence ?? 0) - (matchById(b.matchId)?.sequence ?? 0) || a.matchClockSeconds - b.matchClockSeconds);
}

export function clipsHref(playerId: string, clips: EventClip[]) {
  const actions = [...new Set(clips.map((c) => c.action))];
  const q = new URLSearchParams({ players: playerId });
  if (actions.length) q.set("actions", actions.join(","));
  return "/clips?" + q.toString();
}

export function FamiliaFilter({
  playerId,
  value,
  onChange,
  sourceLabel,
  sourceClass,
}: {
  playerId: string;
  value: FamiliaSel;
  onChange: (f: FamiliaSel) => void;
  sourceLabel: string;
  sourceClass: "lime" | "lav";
}) {
  const clips = playerClips(playerId);
  const familias = FAMILIAS.filter((f) => f.id !== "abp_of" || clips.some((c) => familiaDe(c) === "abp_of"));
  const shown = value === "todas" ? clips : clips.filter((c) => familiaDe(c) === value);
  const label = value === "todas" ? "Todas" : FAMILIAS.find((f) => f.id === value)?.label;
  return (
    <div className="card p-3 flex flex-col gap-2" data-testid="familia-filter">
      <div className="flex items-center gap-2 flex-wrap">
        <b className="text-[12.5px]">Filtrar clips por familia de acción</b>
        <span className={"st " + sourceClass}>{sourceLabel}</span>
      </div>
      <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Familia de acción">
        <button type="button" className={"chip" + (value === "todas" ? " on" : "")} aria-pressed={value === "todas"} onClick={() => onChange("todas")} data-familia="todas">
          Todas · {clips.length}
        </button>
        {familias.map((f) => {
          const n = clips.filter((c) => familiaDe(c) === f.id).length;
          return (
            <button
              key={f.id}
              type="button"
              className={"chip" + (value === f.id ? " on" : "")}
              aria-pressed={value === f.id}
              onClick={() => onChange(f.id)}
              data-familia={f.id}
            >
              {f.label} · {n}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-3 flex-wrap text-[11px] text-[#8A8A98]">
        <span data-testid="familia-count">
          {label}: {shown.length} clip{shown.length === 1 ? "" : "s"} de {clips.length}
        </span>
        <Link href={clipsHref(playerId, value === "todas" ? [] : shown)} className="text-[#C8FF3E] font-semibold" data-testid="familia-biblioteca">
          Abrir {value === "todas" ? "todos" : "esta familia"} en la biblioteca →
        </Link>
      </div>
    </div>
  );
}

export function ClipRow({ ev, showMatch }: { ev: EventClip; showMatch?: boolean }) {
  return (
    <Link
      href={"/player?id=" + ev.id}
      data-clip={ev.id}
      data-familia={familiaDe(ev)}
      className="flex items-center gap-3 px-3.5 py-2.5 border-b border-[#20202A] last:border-0 hover:bg-white/2"
    >
      <span className="text-[12px] font-bold text-[#9E8CFF] tabular-nums w-11">{ev.matchClock}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-[12.5px] font-semibold">{ev.title}</span>
        <span className="block text-[10.5px] text-[#8A8A98]">
          {showMatch ? (matchById(ev.matchId)?.label ?? ev.matchId) + " · " : ""}
          {ACTION_SHORT[ev.action]} · {ev.period}
          {originalTimecode(ev) ? " · video " + originalTimecode(ev) : ""}
          {ev.tags.includes("repeticion") ? " · repetición" : ""}
        </span>
      </span>
      <span className="text-[#C8FF3E] text-[12px] font-semibold flex-none">Abrir clip →</span>
    </Link>
  );
}

export function SampleClipList({ playerId, familia }: { playerId: string; familia: FamiliaSel }) {
  const all = playerClips(playerId);
  const shown = familia === "todas" ? all : all.filter((c) => familiaDe(c) === familia);
  return (
    <div className="card overflow-hidden" data-testid="perfil-clips">
      <div className="px-3.5 py-2.5 border-b border-[#24242E] flex items-center justify-between gap-2 flex-wrap">
        <h4 className="text-[13px] font-bold">
          {shown.length} clip{shown.length === 1 ? "" : "s"} de muestra
          {familia !== "todas" ? " · " + FAMILIAS.find((f) => f.id === familia)?.label : ""}
        </h4>
        <span className="st lav">{SAMPLE_LABEL}</span>
      </div>
      {shown.length === 0 ? (
        <p className="px-3.5 py-3 text-[11.5px] text-[#6E6E7C]">No hay clips de esta familia para este arquero en la muestra.</p>
      ) : (
        shown.map((ev) => <ClipRow key={ev.id} ev={ev} showMatch />)
      )}
    </div>
  );
}

/* ---------- Barra de exportación de la ficha + observaciones ---------- */
export function FichaExportBar({
  playerId,
  buildText,
  sourceLabel,
  sourceClass,
}: {
  playerId: string;
  buildText: (notes: string) => string;
  sourceLabel: string;
  sourceClass: "lime" | "lav";
}) {
  const [notes, setNotes] = useLocalNote("pf-perfil-obs-ea:" + playerId);
  const [copied, setCopied] = useState(false);
  async function copy() {
    await copyText(buildText(notes));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }
  return (
    <section className="card p-3.5 flex flex-col gap-2.5 pf-ficha-root border-l-[3px] border-l-[#C8FF3E]" data-testid="ficha-export">
      <style>{printCss("pf-ficha")}</style>
      <div className="flex items-center gap-2 flex-wrap">
        <b className="text-[13px]">Ficha para el entrenador de arqueros</b>
        <span className={"st " + sourceClass}>{sourceLabel}</span>
      </div>
      <label className="flex flex-col gap-1 text-[11.5px] font-semibold text-[#D7D7E0]">
        Observaciones del entrenador de arqueros
        <textarea
          data-testid="ficha-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Escribí acá tus observaciones. Se guardan solo en este navegador, por arquero."
          className="w-full min-w-0 rounded-lg border border-[#343444] bg-[#12121A] px-2.5 py-2 text-[12.5px] font-normal text-white outline-none focus:border-[#C8FF3E]"
        />
      </label>
      <div className="flex gap-2 flex-wrap items-center">
        <button type="button" className={BTN_GHOST} onClick={copy} data-testid="ficha-copy">
          {copied ? "✓ Ficha copiada" : "Copiar ficha del arquero"}
        </button>
        <button type="button" className={BTN_GHOST} onClick={() => window.print()} data-testid="ficha-print">
          Imprimir / PDF
        </button>
        <span className="text-[10.5px] text-[#6E6E7C]">Las observaciones quedan en este navegador; no se envían a ningún servidor. El criterio final es del cuerpo técnico.</span>
      </div>
      <div className="pf-ficha-print-only" aria-hidden="true">
        {buildText(notes)}
      </div>
    </section>
  );
}
