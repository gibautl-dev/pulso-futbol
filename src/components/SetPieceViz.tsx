import { DROP_ZONES, GOAL_CELLS, type DropZone, type GoalCell } from "@/data/sample-extra";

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

export function GoalMap({
  counts,
  active,
  onSelect,
  accent = "#C8FF3E",
}: {
  counts: Partial<Record<GoalCell, number>>;
  active?: GoalCell | null;
  onSelect?: (c: GoalCell | null) => void;
  accent?: string;
}) {
  const max = Math.max(1, ...Object.values(counts).map((v) => v ?? 0));
  const W = 300;
  const H = 110;
  const cw = (W - 20) / 3;
  const ch = (H - 16) / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="w-full" role="img" aria-label="Mapa de arco">
      <rect x="0" y="0" width={W} height={H + 18} rx="10" fill="#0E0E12" />
      <rect x="10" y="8" width={W - 20} height={H - 8} fill="none" stroke="#EDEDF2" strokeWidth="3" />
      {GOAL_CELLS.map((c) => {
        const n = counts[c.id] ?? 0;
        const on = active === c.id;
        const x = 10 + c.col * cw;
        const y = 8 + c.row * ch;
        return (
          <g key={c.id} style={{ cursor: onSelect ? "pointer" : "default" }} onClick={() => onSelect?.(on ? null : c.id)}>
            <rect x={x + 2} y={y + 2} width={cw - 4} height={ch - 4} rx="5" fill={accent} opacity={on ? 0.9 : n ? 0.12 + (n / max) * 0.55 : 0.05} stroke={on ? accent : "#24242E"} />
            <text x={x + cw / 2} y={y + ch / 2 + 5} fontSize="14" fontWeight="800" textAnchor="middle" fill={on ? "#0E0E12" : "#EDEDF2"}>
              {n}
            </text>
          </g>
        );
      })}
      <line x1="0" x2={W} y1={H} y2={H} stroke="#2E3A2E" />
      <text x={W / 2} y={H + 13} fontSize="8.5" textAnchor="middle" fill="#8A8A98">
        Vista desde el arquero · izquierda / centro / derecha
      </text>
    </svg>
  );
}
