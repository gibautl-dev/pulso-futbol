"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { GOAL_CELLS, SAMPLE_LABEL, type Rival } from "@/data/sample-extra";
import { events, isRealEvent, playerById } from "@/lib/fixture";

const CORNER_LABELS: { key: keyof Rival["cornersFor"]; label: string }[] = [
  { key: "cerrado", label: "cerrados" },
  { key: "abierto", label: "abiertos" },
  { key: "corto", label: "jugada corta" },
  { key: "primer_palo", label: "primer palo" },
  { key: "segundo_palo", label: "segundo palo" },
];

const noteListeners = new Set<() => void>();
function subscribeNotes(cb: () => void) {
  noteListeners.add(cb);
  return () => {
    noteListeners.delete(cb);
  };
}
function readNote(key: string) {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

const NOTICE = "Plantilla de briefing pre-partido sobre datos de muestra; no atribuye tendencias reales ni reemplaza el criterio del CT.";

function topCell(cells: Rival["penaltyTakers"][number]["cells"]) {
  let best: { label: string; n: number } | null = null;
  for (const c of GOAL_CELLS) {
    const n = cells[c.id] ?? 0;
    if (n > 0 && (!best || n > best.n)) best = { label: c.label.toLowerCase(), n };
  }
  return best;
}

function buildBriefing(rival: Rival) {
  const corners = CORNER_LABELS.map((c) => `${rival.cornersFor[c.key]} ${c.label}`).join(", ");
  const sorted = [...CORNER_LABELS].sort((x, y) => rival.cornersFor[y.key] - rival.cornersFor[x.key]);
  const main = sorted[0];
  const offensiveDefense = [
    `Córners a favor del rival (muestra): ${corners}.`,
    `Ejecución más repetida en la muestra: ${main.label} (${rival.cornersFor[main.key]}).`,
  ];
  const keepers = rival.penaltyTakers.map((t) => {
    const top = topCell(t.cells);
    return `${t.name} (${t.foot}) · ${t.attempts} penales de muestra${top ? ` · zona más repetida: ${top.label} (${top.n})` : ""}.`;
  });
  const keeperAlerts = rival.alerts.filter((a) => /arquero|penal|primer palo|salida/i.test(a.text)).map((a) => a.text);
  const defensiveOffense = rival.setPieceShotsConceded.map((s) => `${s.label}: ${s.value} (muestra)`);
  const clips = rival.keyActions
    .map((action) => events.find((e) => !isRealEvent(e) && e.action === action))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));
  return { offensiveDefense, keepers, keeperAlerts, defensiveOffense, clips };
}

export function RivalBriefing({ rival }: { rival: Rival }) {
  const storageKey = `pf-rival-briefing-notes:${rival.id}`;
  const stored = useSyncExternalStore(
    subscribeNotes,
    () => readNote(storageKey),
    () => "",
  );
  const [draft, setDraft] = useState<{ key: string; value: string } | null>(null);
  const notes = draft && draft.key === storageKey ? draft.value : stored;
  const [copied, setCopied] = useState(false);
  const b = buildBriefing(rival);

  function updateNotes(v: string) {
    setDraft({ key: storageKey, value: v });
    try {
      window.localStorage.setItem(storageKey, v);
      noteListeners.forEach((cb) => cb());
    } catch {
      /* almacenamiento local no disponible */
    }
  }

  function plainText() {
    const lines = [
      `Briefing pre-partido para el CT · ${rival.name} · ${rival.nextMatch}`,
      SAMPLE_LABEL,
      NOTICE,
      "",
      "1. Pelota parada defensiva (rival atacando en ABP)",
      ...b.offensiveDefense.map((l) => `· ${l}`),
      "",
      "2. Focos para el arquero",
      ...b.keepers.map((l) => `· ${l}`),
      ...b.keeperAlerts.map((l) => `· Alerta: ${l}`),
      "",
      "3. Pelota parada ofensiva (rival defendiendo ABP)",
      ...b.defensiveOffense.map((l) => `· ${l}`),
      "",
      "4. Alertas de patrones (muestra)",
      ...rival.alerts.map((a) => `· [${a.level}] ${a.text}`),
      "",
      "5. Clips de muestra relacionados",
      ...b.clips.map((c) => `· ${c.matchClock} · ${c.title} · ${playerById(c.playerId)?.displayName ?? ""} · /player?id=${c.id}`),
      "",
      "Notas del cuerpo técnico para la charla",
      notes.trim() ? notes.trim() : "(sin notas)",
    ];
    return lines.join("\n");
  }

  async function copy() {
    const text = plainText();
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
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  const btnGhost =
    "px-3 py-2 rounded-lg text-[12px] font-semibold border border-[#38384C] bg-[#222230] text-white hover:border-[#C8FF3E] transition-colors";

  const sections = [
    { title: "Pelota parada defensiva · rival atacando en ABP", items: b.offensiveDefense },
    { title: "Focos para el arquero", items: [...b.keepers, ...b.keeperAlerts.map((t) => `Alerta: ${t}`)] },
    { title: "Pelota parada ofensiva · rival defendiendo ABP", items: b.defensiveOffense },
  ];

  return (
    <section id="briefing-prepartido" data-testid="rival-briefing" className="card p-4 flex flex-col gap-3 border-l-[3px] border-l-[#C8FF3E] scroll-mt-4 rb-root">
      <style>{`
        .rb-print-only { display: none; }
        @media print {
          body { background: #fff !important; }
          body *:not(:has(.rb-print-only)):not(.rb-print-only):not(.rb-print-only *) { display: none !important; }
          .rb-root .rb-print-only, .rb-root .rb-print-only * { visibility: visible !important; }
          .rb-root .rb-print-only { display: block !important; position: absolute; left: 0; top: 0; width: 100%; color: #111 !important; font-size: 11pt; white-space: pre-wrap; }
        }
      `}</style>
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold">Briefing pre-partido para el CT · {rival.name}</h2>
          <p className="text-[11px] text-[#8A8A98] mt-0.5">{rival.nextMatch} · focos de arquero y pelota parada ofensiva/defensiva</p>
        </div>
        <span className="st lav">{SAMPLE_LABEL}</span>
      </div>
      <p className="text-[11.5px] text-[#C9C3FF]" data-testid="briefing-notice">{NOTICE}</p>

      <div className="grid gap-2.5 lg:grid-cols-3">
        {sections.map((s) => (
          <div key={s.title} className="border border-[#24242E] rounded-[10px] p-3 bg-[#121218] flex flex-col gap-1.5">
            <b className="text-[12.5px] leading-tight">{s.title}</b>
            <ul className="flex flex-col gap-1">
              {s.items.map((it) => (
                <li key={it} className="text-[11.5px] text-[#C4C4CF] leading-snug">· {it}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5 items-center">
        <span className="text-[10.5px] text-[#8A8A98] mr-1">Clips de muestra relacionados:</span>
        {b.clips.map((c) => (
          <Link key={c.id} href={`/player?id=${c.id}`} className="chip tag">
            {c.matchClock} · {c.title}
          </Link>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-[11.5px] font-semibold text-[#D7D7E0]">
        Notas del cuerpo técnico para la charla
        <textarea
          data-testid="briefing-notes"
          value={notes}
          onChange={(e) => updateNotes(e.target.value)}
          rows={3}
          placeholder="Escribí acá las consignas para la charla. Se guardan en este navegador para este rival."
          className="w-full min-w-0 rounded-lg border border-[#343444] bg-[#12121A] px-2.5 py-2 text-[12.5px] font-normal text-white outline-none focus:border-[#C8FF3E]"
        />
      </label>

      <div className="flex gap-2 flex-wrap items-center">
        <button type="button" className={btnGhost} onClick={copy} data-testid="briefing-copy">
          {copied ? "✓ Briefing copiado" : "Copiar briefing"}
        </button>
        <button type="button" className={btnGhost} onClick={() => window.print()} data-testid="briefing-print">
          Imprimir / PDF
        </button>
        <span className="text-[10.5px] text-[#6E6E7C]">Las notas quedan guardadas localmente por rival; no se envían a ningún servidor.</span>
      </div>

      <div className="rb-print-only" aria-hidden="true">{plainText()}</div>
    </section>
  );
}
