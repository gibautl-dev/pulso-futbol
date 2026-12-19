"use client";

import { useState } from "react";
import type {
  WyscoutDiscoveryStatus,
  WyscoutDiscoverySummary,
  WyscoutIndexItem,
  WyscoutVideoCandidate,
} from "@/lib/pelota-parada/wyscout-index";

function formatArtDateTime(iso: string | null | undefined): string {
  if (!iso) return "Sin corridas todavía";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return (
      new Intl.DateTimeFormat("es-AR", {
        timeZone: "America/Buenos_Aires",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(d) + " ART"
    );
  } catch {
    return iso;
  }
}

function formatClock(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec < 0) return "";
  const s = Math.floor(sec);
  return String(Math.floor(s / 60)) + ":" + String(s % 60).padStart(2, "0");
}

export function effectiveDiscoveryStatus(
  item: WyscoutIndexItem,
  candidates: WyscoutVideoCandidate[],
): WyscoutDiscoveryStatus {
  if ((item.enlaces_externos?.length ?? 0) > 0) return "verificado";
  const active = candidates.filter((c) => !c.rejected_by_user && c.classification !== "descartado");
  if (active.some((c) => c.confirmed_by_user || c.classification === "verificado")) return "verificado";
  if (active.some((c) => c.classification === "candidato")) return "candidato";
  if (active.some((c) => c.classification === "resumen")) return "resumen";
  return item.discovery_status ?? "sin_coincidencia";
}

const STATUS_META: Record<WyscoutDiscoveryStatus, { label: string; cls: string }> = {
  verificado: {
    label: "Video puntual verificado",
    cls: "border-[#c8ff3e66] bg-[#c8ff3e14] text-[#c8ff3e]",
  },
  candidato: {
    label: "Candidato a revisar",
    cls: "border-[#ffc46b66] bg-[#ffc46b14] text-[#ffc46b]",
  },
  resumen: {
    label: "Resumen del partido",
    cls: "border-[#7c6bff66] bg-[#7c6bff16] text-[#c9c3ff]",
  },
  sin_coincidencia: {
    label: "Sin coincidencia",
    cls: "border-[#3a3a4a] bg-[#181822] text-[#9A9AA8]",
  },
};

export function SpWyscoutDiscoveryPanel({
  summary,
  running,
  runError,
  statusFilter,
  onStatusFilter,
  onRunNow,
}: {
  summary: WyscoutDiscoverySummary | null;
  running: boolean;
  runError: string | null;
  statusFilter: string;
  onStatusFilter: (v: string) => void;
  onRunNow: () => void;
}) {
  if (!summary) return null;
  const lastRunAt = summary.lastRun?.finished_at ?? summary.lastRun?.started_at ?? null;

  return (
    <div
      className="rounded-lg border border-[#2a2a38] bg-[#101017] p-3 flex flex-col gap-2.5"
      data-testid="wyscout-discovery-panel"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[12px] font-bold text-[#ffffff]">
              Búsqueda automática de videos públicos
            </span>
            <span className="text-[10.5px] px-2 py-0.5 rounded border border-[#2e2e3e] bg-[#171720] text-[#C4C4CF]">
              {summary.pendingScopeCount} pendientes sin enlace puntual · {summary.alreadyVerifiedCount} verificadas preservadas
            </span>
          </div>
          <p className="text-[11px] text-[#8A8A98]">
            Solo auto-vincula con evidencia inequívoca de la acción y su segundo en el video. Nunca usa el reloj del partido como tiempo de resumen ni pisa confirmados o descartados.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunNow}
          disabled={running}
          data-testid="wyscout-discovery-run-btn"
          className="text-[11.5px] font-semibold px-3 py-1.5 rounded-md border border-[#c8ff3e66] bg-[#c8ff3e16] text-[#c8ff3e] hover:bg-[#c8ff3e26] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
        >
          {running ? "Buscando videos públicos..." : "Ejecutar búsqueda ahora"}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
        <button
          type="button"
          onClick={() => onStatusFilter(statusFilter === "verificado" ? "" : "verificado")}
          data-testid="wyscout-cov-verificado"
          className={
            "rounded-md border px-2.5 py-1.5 text-left transition-colors cursor-pointer " +
            (statusFilter === "verificado"
              ? "border-[#c8ff3e] bg-[#c8ff3e1c]"
              : "border-[#242432] bg-[#0e0e14] hover:border-[#3e3e52]")
          }
        >
          <div className="text-[10px] text-[#9A9AA8]">Video puntual verificado</div>
          <div className="text-[14px] font-mono font-bold text-[#c8ff3e]">{summary.counts.verificado}</div>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilter(statusFilter === "candidato" ? "" : "candidato")}
          data-testid="wyscout-cov-candidato"
          className={
            "rounded-md border px-2.5 py-1.5 text-left transition-colors cursor-pointer " +
            (statusFilter === "candidato"
              ? "border-[#ffc46b] bg-[#ffc46b1c]"
              : "border-[#242432] bg-[#0e0e14] hover:border-[#3e3e52]")
          }
        >
          <div className="text-[10px] text-[#9A9AA8]">Candidato a revisar</div>
          <div className="text-[14px] font-mono font-bold text-[#ffc46b]">{summary.counts.candidato}</div>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilter(statusFilter === "resumen" ? "" : "resumen")}
          data-testid="wyscout-cov-resumen"
          className={
            "rounded-md border px-2.5 py-1.5 text-left transition-colors cursor-pointer " +
            (statusFilter === "resumen"
              ? "border-[#7c6bff] bg-[#7c6bff1c]"
              : "border-[#242432] bg-[#0e0e14] hover:border-[#3e3e52]")
          }
        >
          <div className="text-[10px] text-[#9A9AA8]">Resumen del partido</div>
          <div className="text-[14px] font-mono font-bold text-[#c9c3ff]">{summary.counts.resumen}</div>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilter(statusFilter === "sin_coincidencia" ? "" : "sin_coincidencia")}
          data-testid="wyscout-cov-sin-coincidencia"
          className={
            "rounded-md border px-2.5 py-1.5 text-left transition-colors cursor-pointer " +
            (statusFilter === "sin_coincidencia"
              ? "border-[#9A9AA8] bg-[#222230]"
              : "border-[#242432] bg-[#0e0e14] hover:border-[#3e3e52]")
          }
        >
          <div className="text-[10px] text-[#9A9AA8]">Sin coincidencia</div>
          <div className="text-[14px] font-mono font-bold text-[#ededf2]">{summary.counts.sin_coincidencia}</div>
        </button>

        <div
          className="rounded-md border border-[#242432] bg-[#0e0e14] px-2.5 py-1.5 text-left"
          data-testid="wyscout-cov-descartado"
        >
          <div className="text-[10px] text-[#9A9AA8]">Descartados</div>
          <div className="text-[14px] font-mono font-bold text-[#8A8A98]">{summary.counts.descartado}</div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-[#9A9AA8] border-t border-[#1e1e2a] pt-2">
        <div className="flex items-center gap-3 flex-wrap">
          <span data-testid="wyscout-discovery-last-run">
            <b className="text-[#d8d8e4]">Última corrida:</b> {formatArtDateTime(lastRunAt)}
          </span>
          <span data-testid="wyscout-discovery-next-run">
            <b className="text-[#d8d8e4]">Próxima semanal:</b>{" "}
            {summary.nextScheduledRun ? formatArtDateTime(summary.nextScheduledRun) : "Sin pendientes"}
          </span>
          <span>
            <b className="text-[#d8d8e4]">API YouTube:</b>{" "}
            {summary.youtubeApiConfigured ? "Configurada" : "Sin API key en servidor (fuentes públicas)"}
          </span>
        </div>
        {statusFilter && (
          <button
            type="button"
            onClick={() => onStatusFilter("")}
            className="text-[11px] text-[#c8ff3e] hover:underline cursor-pointer"
          >
            Ver todos los estados
          </button>
        )}
      </div>

      {(runError || summary.errors.length > 0) && (
        <div
          className="rounded-md border border-[#ffc46b44] bg-[#ffc46b0d] px-2.5 py-2 text-[11px] text-[#ffdca2] flex flex-col gap-1"
          data-testid="wyscout-discovery-errors"
        >
          <div className="font-semibold">Avisos / bloqueos de fuentes en la última corrida:</div>
          {runError && <div>• {runError}</div>}
          {summary.errors.slice(0, 4).map((e, idx) => (
            <div key={e.source + e.code + idx}>
              • <span className="font-mono text-[10.5px]">{e.source}</span>: {e.message}
              {e.match ? " (" + e.match + ")" : ""}
            </div>
          ))}
          {summary.errors.length > 4 && (
            <div className="text-[#9A9AA8]">... y {summary.errors.length - 4} avisos adicionales.</div>
          )}
        </div>
      )}
    </div>
  );
}

export function SpWyscoutRowDiscovery({
  item,
  candidates,
  busyCandidateId,
  onConfirm,
  onReject,
}: {
  item: WyscoutIndexItem;
  candidates: WyscoutVideoCandidate[];
  busyCandidateId: string | null;
  onConfirm: (eventId: string, candidateId: string, timestampInput: string) => Promise<void>;
  onReject: (eventId: string, candidateId: string) => Promise<void>;
}) {
  const [timeInputs, setTimeInputs] = useState<Record<string, string>>({});
  const status = effectiveDiscoveryStatus(item, candidates);
  const meta = STATUS_META[status];
  const reviewable = candidates.filter(
    (c) => !c.rejected_by_user && c.classification !== "descartado" && !c.confirmed_by_user && c.classification !== "verificado",
  );

  return (
    <div
      className="flex flex-col gap-1.5 border-t border-[#1c1c28] pt-2 text-[11.5px]"
      data-testid="wyscout-row-discovery"
      data-discovery-status={status}
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className={"text-[10.5px] font-semibold px-2 py-0.5 rounded border " + meta.cls}
          data-testid="wyscout-row-discovery-badge"
        >
          {meta.label}
        </span>
        {item.discovery_last_checked_at && (
          <span className="text-[10.5px] text-[#7E7E8C]">
            Revisado: {formatArtDateTime(item.discovery_last_checked_at)}
          </span>
        )}
      </div>

      {reviewable.length > 0 && item.id && (
        <div className="flex flex-col gap-1.5">
          {reviewable.map((c) => {
            const val = timeInputs[c.id] ?? (c.timestamp_seconds !== null ? formatClock(c.timestamp_seconds) : "");
            const isBusy = busyCandidateId === c.id;
            return (
              <div
                key={c.id}
                data-testid="wyscout-candidate-card"
                data-candidate-classification={c.classification}
                className="rounded-md border border-[#252536] bg-[#111119] px-2.5 py-2 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#1a1a28] text-[#C4C4CF] border border-[#2d2d40]">
                      {c.source_channel || c.source}
                    </span>
                    <span className="text-[11.5px] font-semibold text-[#ededf2] break-words">
                      {c.title || "Video público"}
                    </span>
                    {c.timestamp_seconds !== null && (
                      <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#ffc46b1a] text-[#ffc46b] border border-[#ffc46b44]">
                        t={formatClock(c.timestamp_seconds)}
                      </span>
                    )}
                  </div>
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="wyscout-candidate-review-link"
                    className="text-[11px] font-semibold px-2 py-1 rounded border border-[#7c6bff66] bg-[#7c6bff16] text-[#c9c3ff] hover:bg-[#7c6bff28] transition-colors shrink-0"
                  >
                    {c.timestamp_seconds !== null
                      ? "Revisar video · " + (c.source_channel || c.source) + " " + formatClock(c.timestamp_seconds) + " ↗"
                      : "Revisar video ↗"}
                  </a>
                </div>

                <div className="text-[11px] text-[#B4B4C2]" data-testid="wyscout-candidate-evidence">
                  {c.evidence}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <label className="text-[10.5px] text-[#8A8A98] flex items-center gap-1">
                    Tiempo en video (mm:ss):
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => setTimeInputs((prev) => ({ ...prev, [c.id]: e.target.value }))}
                      placeholder="ej. 1:32"
                      aria-label="Tiempo en el video"
                      data-testid="wyscout-candidate-time-input"
                      className="w-[74px] bg-[#0d0d13] border border-[#2d2d40] rounded px-1.5 py-0.5 text-[11px] font-mono text-[#ededf2]"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onConfirm(item.id as string, c.id, val)}
                    data-testid="wyscout-candidate-confirm"
                    className="text-[11px] font-semibold px-2 py-0.5 rounded border border-[#c8ff3e55] bg-[#c8ff3e14] text-[#c8ff3e] hover:bg-[#c8ff3e26] disabled:opacity-50 cursor-pointer"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onReject(item.id as string, c.id)}
                    data-testid="wyscout-candidate-reject"
                    className="text-[11px] px-2 py-0.5 rounded border border-[#3a3a4c] bg-[#161620] text-[#b4b4c2] hover:text-[#ff8a8a] hover:border-[#ff8a8a55] disabled:opacity-50 cursor-pointer"
                  >
                    Descartar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
