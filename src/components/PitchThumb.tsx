export function PitchThumb({
  accent = "lime",
  duration,
}: {
  accent?: "lime" | "lavender";
  duration?: string;
}) {
  const color = accent === "lime" ? "#C8FF3E" : "#9E8CFF";
  return (
    <div className="relative overflow-hidden rounded-[7px] border border-[#2A2A35]" style={{ width: 92, height: 56, flex: "none" }}>
      <svg width="92" height="56" viewBox="0 0 92 56" aria-hidden>
        <rect width="92" height="56" fill="#1E4429" />
        {Array.from({ length: 8 }).map((_, i) => (
          <rect key={i} x={i * 11.5} width="5.75" height="56" fill="#ffffff" opacity=".035" />
        ))}
        <g fill="none" stroke="#ffffff" strokeOpacity=".45" strokeWidth="1">
          <rect x="3" y="3" width="86" height="50" />
          <line x1="46" y1="3" x2="46" y2="53" />
          <circle cx="46" cy="28" r="8" />
          <rect x="3" y="15" width="13" height="26" />
          <rect x="76" y="15" width="13" height="26" />
        </g>
        <circle cx="84" cy="34" r="9" fill={color} opacity=".25" />
        <circle cx="84" cy="34" r="3.2" fill={color} />
      </svg>
      {duration ? (
        <span className="absolute right-1 bottom-[3px] text-[9px] font-bold bg-black/65 px-1 rounded-[3px]">
          {duration}
        </span>
      ) : null}
    </div>
  );
}
