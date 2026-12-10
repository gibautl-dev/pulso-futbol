import { DROP_ZONES, FK_CELLS, GOAL_CELLS, type DropZone, type FkCell, type GoalCell } from "@/data/sample-extra";

export function DropZoneMap({
  counts,
  active,
  onSelect,
  title = "Zonas de caída",
}: {
  counts: Partial<Record<DropZone, number>>;
  active?: DropZone | null;
  onSelect?: (z: DropZone | null) => void;
  title?: string;
}) {
  const max = Math.max(1, ...Object.values(counts).map((v) => v ?? 0));
  return (
    <svg viewBox="0 0 340 160" className="w-full" role="img" aria-label={title}>
      <rect x="0" y="0" width="340" height="160" rx="10" fill="#0E0E12" />
      <g stroke="#2E3A2E" strokeWidth="1.5" fill="none">
        <rect x="70" y="8" width="200" height="112" />
        <rect x="120" y="8" width="100" height="44" />
        <rect x="150" y="2" width="40" height="6" stroke="#C8FF3E" />
        <circle cx="170" cy="86" r="2" fill="#2E3A2E" />
        <path d="M140 120 A30 30 0 0 0 200 120" />
      </g>
      <circle cx="330" cy="8" r="3" fill="#9E8CFF" />
      {DROP_ZONES.map((z) => {
        const n = counts[z.id] ?? 0;
        const r = 7 + (n / max) * 15;
        const on = active === z.id;
        return (
          <g key={z.id} style={{ cursor: onSelect ? "pointer" : "default" }} onClick={() => onSelect?.(on ? null : z.id)}>
            <circle cx={z.x} cy={z.y} r={r} fill={on ? "#C8FF3E" : "#9E8CFF"} opacity={n ? (on ? 0.95 : 0.55) : 0.12} />
            <text x={z.x} y={z.y + 4} fontSize="11" fontWeight="700" textAnchor="middle" fill={on ? "#0E0E12" : "#EDEDF2"}>
              {n}
            </text>
            <text x={z.x} y={z.y + r + 11} fontSize="8.5" textAnchor="middle" fill="#8A8A98">
              {z.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Mapa de arco 3x2 (alto/bajo × izquierda/centro/derecha), visto DESDE EL ARQUERO:
 * "izquierda" y "derecha" son las del arquero mirando al pateador.
 * `counts` = muestra (lavanda por defecto). `realCounts` = celdas etiquetadas a mano sobre video real
 * (acento Argentina–Benín, marca "REAL"). Nunca se mezclan en un mismo número.
 */
export function GoalMap({
  counts,
  active,
  onSelect,
  accent = "#9E8CFF",
  realCounts,
  realAccent = "#6CACE4",
}: {
  counts: Partial<Record<GoalCell, number>>;
  active?: GoalCell | null;
  onSelect?: (c: GoalCell | null) => void;
  accent?: string;
  realCounts?: Partial<Record<GoalCell, number>>;
  realAccent?: string;
}) {
  const max = Math.max(1, ...Object.values(counts).map((v) => v ?? 0));
  const LM = 38; // margen izquierdo para "Alto" / "Bajo"
  const TM = 18; // margen superior para columnas
  const W = 320;
  const GW = W - LM - 10;
  const GH = 96;
  const cw = GW / 3;
  const ch = GH / 2;
  const H = TM + GH + 26;
  const colLabels = ["Izquierda", "Centro", "Derecha"];
  const rowLabels = ["Alto", "Bajo"];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Mapa de arco visto desde el arquero">
      <rect x="0" y="0" width={W} height={H} rx="10" fill="#0E0E12" />
      {colLabels.map((l, i) => (
        <text key={l} x={LM + i * cw + cw / 2} y={TM - 6} fontSize="9.5" fontWeight="700" textAnchor="middle" fill="#C4C4CF">
          {l}
        </text>
      ))}
      {rowLabels.map((l, i) => (
        <text key={l} x={LM - 6} y={TM + i * ch + ch / 2 + 3} fontSize="9.5" fontWeight="700" textAnchor="end" fill="#C4C4CF">
          {l}
        </text>
      ))}
      <rect x={LM} y={TM} width={GW} height={GH} fill="none" stroke="#EDEDF2" strokeWidth="3" />
      {GOAL_CELLS.map((c) => {
        const n = counts[c.id] ?? 0;
        const r = realCounts?.[c.id] ?? 0;
        const on = active === c.id;
        const x = LM + c.col * cw;
        const y = TM + c.row * ch;
        return (
          <g key={c.id} style={{ cursor: onSelect ? "pointer" : "default" }} onClick={() => onSelect?.(on ? null : c.id)}>
            <rect x={x + 2} y={y + 2} width={cw - 4} height={ch - 4} rx="5" fill={accent} opacity={on ? 0.9 : n ? 0.12 + (n / max) * 0.55 : 0.05} stroke={on ? accent : "#24242E"} />
            <text x={x + cw / 2} y={y + ch / 2 + 5} fontSize="14" fontWeight="800" textAnchor="middle" fill={on ? "#0E0E12" : "#EDEDF2"}>
              {n}
            </text>
            {r ? (
              <g>
                <rect x={x + 3.5} y={y + 3.5} width={cw - 7} height={ch - 7} rx="4" fill="none" stroke={realAccent} strokeWidth="2" />
                <rect x={x + cw - 34} y={y + 5} width="28" height="12" rx="6" fill={realAccent} />
                <text x={x + cw - 20} y={y + 14} fontSize="8" fontWeight="800" textAnchor="middle" fill="#0E0E12">
                  REAL {r}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}
      <text x={LM + GW / 2} y={TM + GH + 15} fontSize="9" textAnchor="middle" fill="#A9A9B6">
        Visto desde el arquero · izquierda y derecha son las del arquero
      </text>
    </svg>
  );
}

/**
 * Mapa de zonas de tiro libre directo: arco 3x2 con la barrera dibujada a la izquierda.
 * Columnas: lado de la barrera / centro / lado del arquero (el arquero cubre el palo lejano a la barrera).
 * Todo lo que se cuenta acá es de MUESTRA (ilustrativo, no real).
 */
export function FreeKickMap({
  counts,
  active,
  onSelect,
}: {
  counts: Partial<Record<FkCell, number>>;
  active?: FkCell | null;
  onSelect?: (c: FkCell | null) => void;
}) {
  const max = Math.max(1, ...Object.values(counts).map((v) => v ?? 0));
  const LM = 38;
  const TM = 18;
  const W = 320;
  const GW = W - LM - 10;
  const GH = 96;
  const cw = GW / 3;
  const ch = GH / 2;
  const H = TM + GH + 50;
  const cols = ["Lado barrera", "Centro", "Lado arquero"];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Mapa de zonas de tiro libre">
      <rect x="0" y="0" width={W} height={H} rx="10" fill="#0E0E12" />
      {cols.map((l, i) => (
        <text key={l} x={LM + i * cw + cw / 2} y={TM - 6} fontSize="9.5" fontWeight="700" textAnchor="middle" fill="#C4C4CF">
          {l}
        </text>
      ))}
      {["Alto", "Bajo"].map((l, i) => (
        <text key={l} x={LM - 6} y={TM + i * ch + ch / 2 + 3} fontSize="9.5" fontWeight="700" textAnchor="end" fill="#C4C4CF">
          {l}
        </text>
      ))}
      <rect x={LM} y={TM} width={GW} height={GH} fill="none" stroke="#EDEDF2" strokeWidth="3" />
      {FK_CELLS.map((c) => {
        const n = counts[c.id] ?? 0;
        const on = active === c.id;
        const x = LM + c.col * cw;
        const y = TM + c.row * ch;
        return (
          <g key={c.id} style={{ cursor: onSelect ? "pointer" : "default" }} onClick={() => onSelect?.(on ? null : c.id)}>
            <rect x={x + 2} y={y + 2} width={cw - 4} height={ch - 4} rx="5" fill="#9E8CFF" opacity={on ? 0.9 : n ? 0.12 + (n / max) * 0.55 : 0.05} stroke={on ? "#9E8CFF" : "#24242E"} />
            <text x={x + cw / 2} y={y + ch / 2 + 2} fontSize="14" fontWeight="800" textAnchor="middle" fill={on ? "#0E0E12" : "#EDEDF2"}>
              {n}
            </text>
            <text x={x + cw / 2} y={y + ch / 2 + 14} fontSize="7.5" textAnchor="middle" fill={on ? "#0E0E12" : "#C4C4CF"}>
              {c.short}
            </text>
          </g>
        );
      })}
      {/* Barrera: cuatro figuras delante del lado izquierdo del arco */}
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <circle cx={LM + 12 + i * 10} cy={TM + GH + 12} r="3" fill="#6E6E7C" />
          <rect x={LM + 9 + i * 10} y={TM + GH + 15} width="6" height="12" rx="2" fill="#6E6E7C" />
        </g>
      ))}
      <text x={LM + 56} y={TM + GH + 24} fontSize="8.5" fill="#A9A9B6">
        ← barrera (lado izquierdo del arco)
      </text>
      <text x={LM + GW / 2} y={TM + GH + 42} fontSize="8.5" textAnchor="middle" fill="#8A8A98">
        Vista desde el tirador · ilustrativo, no real
      </text>
    </svg>
  );
}
