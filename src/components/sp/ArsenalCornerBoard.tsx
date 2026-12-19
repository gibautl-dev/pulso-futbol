"use client";

import { useId } from "react";
import type { ArsenalCornerId } from "@/lib/pelota-parada/arsenal-ideas";

interface BoardProps {
  routineId: ArsenalCornerId;
  compact?: boolean;
}

function PlayerNode({
  x,
  y,
  label,
  sub,
  tone = "attack",
}: {
  x: number;
  y: number;
  label: string;
  sub?: string;
  tone?: "primary" | "screen" | "taker" | "keeper" | "second" | "attack";
}) {
  const palette: Record<string, { fill: string; stroke: string; text: string }> = {
    primary: { fill: "#C8FF3D", stroke: "#182411", text: "#0E150B" },
    second: { fill: "#5CE1E6", stroke: "#0E2226", text: "#08171A" },
    screen: { fill: "#9E8CFF", stroke: "#1B1633", text: "#0E0C1D" },
    taker: { fill: "#F5C451", stroke: "#261E0A", text: "#181306" },
    keeper: { fill: "#384152", stroke: "#9CA3AF", text: "#F3F4F6" },
    attack: { fill: "#23302A", stroke: "#8AA899", text: "#E6F4EC" },
  };
  const p = palette[tone] ?? palette.attack;
  return (
    <g>
      <circle cx={x} cy={y} r={10} fill={p.fill} stroke={p.stroke} strokeWidth={1.6} />
      <text
        x={x}
        y={y + 3.2}
        textAnchor="middle"
        fontSize="7.2"
        fontWeight="800"
        fill={p.text}
        style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif" }}
      >
        {label}
      </text>
      {sub && (
        <text
          x={x}
          y={y + 19}
          textAnchor="middle"
          fontSize="7.2"
          fontWeight="600"
          fill="#D7E6DD"
          style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif" }}
        >
          {sub}
        </text>
      )}
    </g>
  );
}

export function ArsenalCornerBoard({ routineId, compact = false }: BoardProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const mBall = `ball-${uid}`;
  const mPrimary = `prim-${uid}`;
  const mScreen = `scr-${uid}`;
  const mSecond = `sec-${uid}`;

  const isLeft = routineId === "arsenal-mun-01" || routineId === "arsenal-cry-01";

  return (
    <div className="rounded-lg border border-[#24362C] bg-[#0B1510] p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 text-[10px] text-[#9AB3A4]">
        <span className="font-semibold uppercase tracking-wider text-[#C8FF3D]">
          Pizarra táctica · {isLeft ? "Esquina izquierda" : "Esquina derecha (espejo)"}
        </span>
        <span>Esquema orientativo</span>
      </div>

      <svg
        viewBox="0 0 360 220"
        role="img"
        aria-label={`Pizarra táctica ${routineId}`}
        className={`w-full h-auto rounded-md border border-[#1E3327] bg-[#0E1E16] ${compact ? "max-h-[195px]" : ""}`}
      >
        <defs>
          <marker id={mBall} markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
            <path d="M0,0.5 L6.5,3.5 L0,6.5 Z" fill="#F5C451" />
          </marker>
          <marker id={mPrimary} markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
            <path d="M0,0.5 L6.5,3.5 L0,6.5 Z" fill="#C8FF3D" />
          </marker>
          <marker id={mScreen} markerWidth="6.5" markerHeight="6.5" refX="5" refY="3.2" orient="auto">
            <path d="M0,0.5 L6,3.2 L0,6 Z" fill="#9E8CFF" />
          </marker>
          <marker id={mSecond} markerWidth="6.5" markerHeight="6.5" refX="5" refY="3.2" orient="auto">
            <path d="M0,0.5 L6,3.2 L0,6 Z" fill="#5CE1E6" />
          </marker>
        </defs>

        {/* Franjas sutiles de césped */}
        <rect x="0" y="0" width="360" height="220" fill="#0E1D15" />
        <rect x="0" y="24" width="360" height="36" fill="#11241A" opacity="0.65" />
        <rect x="0" y="96" width="360" height="36" fill="#11241A" opacity="0.65" />
        <rect x="0" y="168" width="360" height="36" fill="#11241A" opacity="0.65" />

        {/* Líneas de cancha (media área ofensiva) */}
        <g stroke="#2F5944" strokeWidth="1.4" fill="none">
          {/* Línea de fondo y laterales */}
          <line x1="16" y1="24" x2="344" y2="24" />
          <line x1="16" y1="24" x2="16" y2="212" />
          <line x1="344" y1="24" x2="344" y2="212" />
          {/* Arco */}
          <rect x="142" y="12" width="76" height="12" stroke="#98C4AD" strokeWidth="1.6" />
          {/* Área chica */}
          <rect x="108" y="24" width="144" height="44" />
          {/* Área grande */}
          <rect x="52" y="24" width="256" height="132" />
          {/* Punto penal y medialuna */}
          <circle cx="180" cy="112" r="2.2" fill="#4B7F64" />
          <path d="M 134 156 A 56 56 0 0 0 226 156" />
          {/* Arcos de córner */}
          <path d="M 16 34 A 10 10 0 0 0 26 24" />
          <path d="M 334 24 A 10 10 0 0 0 344 34" />
        </g>

        {/* Etiquetas sutiles de postes */}
        <text x="136" y="34" textAnchor="end" fontSize="6.5" fill="#6F9A84">1.er palo (izq)</text>
        <text x="224" y="34" textAnchor="start" fontSize="6.5" fill="#6F9A84">2.º palo (der)</text>

        {/* Rutina 1: Man United — Rice (izq) a Timber, anticipo al primer palo */}
        {routineId === "arsenal-mun-01" && (
          <g>
            {/* Zona objetivo primer palo */}
            <ellipse cx="144" cy="56" rx="22" ry="13" fill="#C8FF3D" opacity="0.14" stroke="#C8FF3D" strokeDasharray="3 2" strokeWidth="0.9" />
            {/* Vuelo balón Rice -> primer palo */}
            <path d="M 24 30 Q 82 22 138 52" fill="none" stroke="#F5C451" strokeWidth="2.1" strokeDasharray="5 3" markerEnd={`url(#${mBall})`} />
            {/* Pelotón en 2.º palo que arrastra marcas hacia el centro */}
            <path d="M 224 86 Q 208 76 190 76" fill="none" stroke="#9E8CFF" strokeWidth="1.6" markerEnd={`url(#${mScreen})`} />
            <path d="M 244 124 Q 222 108 198 102" fill="none" stroke="#9E8CFF" strokeWidth="1.6" markerEnd={`url(#${mScreen})`} />
            {/* Fijador sobre arquero */}
            <path d="M 164 62 L 172 44" fill="none" stroke="#9E8CFF" strokeWidth="1.5" markerEnd={`url(#${mScreen})`} />
            {/* Carrera principal de Timber en diagonal corta al primer palo */}
            <path d="M 188 124 Q 162 96 146 62" fill="none" stroke="#C8FF3D" strokeWidth="2.4" markerEnd={`url(#${mPrimary})`} />

            <PlayerNode x={180} y={36} label="ARQ" tone="keeper" />
            <PlayerNode x={24} y={34} label="RI" sub="Rice" tone="taker" />
            <PlayerNode x={162} y={66} label="FJ" sub="Fijador" tone="screen" />
            <PlayerNode x={232} y={88} label="A1" sub="Arrastre 1" tone="screen" />
            <PlayerNode x={254} y={128} label="A2" sub="Arrastre 2" tone="screen" />
            <PlayerNode x={190} y={130} label="TI" sub="Timber" tone="primary" />
          </g>
        )}

        {/* Rutina 2: Man United — Saka (der) al segundo palo, Partey baja al centro, Saliba desvío */}
        {routineId === "arsenal-mun-02" && (
          <g>
            {/* Zonas objetivo: 2.º palo y área chica */}
            <ellipse cx="132" cy="64" rx="20" ry="13" fill="#C8FF3D" opacity="0.14" stroke="#C8FF3D" strokeDasharray="3 2" strokeWidth="0.9" />
            <ellipse cx="178" cy="54" rx="20" ry="12" fill="#5CE1E6" opacity="0.15" stroke="#5CE1E6" strokeDasharray="3 2" strokeWidth="0.9" />
            {/* Vuelo balón Saka (der) -> segundo palo (izq del arco) */}
            <path d="M 336 30 Q 246 8 140 58" fill="none" stroke="#F5C451" strokeWidth="2.1" strokeDasharray="5 3" markerEnd={`url(#${mBall})`} />
            {/* Sobrecarga inicial en centro/1.er palo para hundir defensa */}
            <path d="M 224 92 Q 214 70 202 58" fill="none" stroke="#9E8CFF" strokeWidth="1.6" markerEnd={`url(#${mScreen})`} />
            {/* Partey atacando 2.º palo */}
            <path d="M 114 126 Q 122 96 130 70" fill="none" stroke="#C8FF3D" strokeWidth="2.4" markerEnd={`url(#${mPrimary})`} />
            {/* Cabezazo de Partey al centro del área chica */}
            <path d="M 138 62 Q 158 52 172 54" fill="none" stroke="#5CE1E6" strokeWidth="2" strokeDasharray="3 2" markerEnd={`url(#${mSecond})`} />
            {/* Saliba atacando desvío en área chica */}
            <path d="M 188 106 L 180 62" fill="none" stroke="#5CE1E6" strokeWidth="2.2" markerEnd={`url(#${mSecond})`} />

            <PlayerNode x={184} y={36} label="ARQ" tone="keeper" />
            <PlayerNode x={336} y={34} label="SA" sub="Saka" tone="taker" />
            <PlayerNode x={226} y={96} label="SC" sub="Arrastre" tone="screen" />
            <PlayerNode x={112} y={132} label="PA" sub="Partey" tone="primary" />
            <PlayerNode x={190} y={114} label="SL" sub="Saliba" tone="second" />
          </g>
        )}

        {/* Rutina 3: Crystal Palace — Rice (izq), arrastres de Trossard y Saliba para liberar a Gabriel al 2.º palo */}
        {routineId === "arsenal-cry-01" && (
          <g>
            {/* Zona objetivo 2.º palo (derecha del arco) */}
            <ellipse cx="228" cy="60" rx="22" ry="14" fill="#C8FF3D" opacity="0.15" stroke="#C8FF3D" strokeDasharray="3 2" strokeWidth="0.9" />
            {/* Vuelo balón Rice (izq) -> 2.º palo */}
            <path d="M 24 30 Q 124 8 220 54" fill="none" stroke="#F5C451" strokeWidth="2.1" strokeDasharray="5 3" markerEnd={`url(#${mBall})`} />
            {/* Arrastres / pantallas de Trossard (1.er palo) y Saliba (centro) */}
            <path d="M 164 102 Q 148 80 136 62" fill="none" stroke="#9E8CFF" strokeWidth="1.8" markerEnd={`url(#${mScreen})`} />
            <path d="M 196 104 Q 184 82 178 62" fill="none" stroke="#9E8CFF" strokeWidth="1.8" markerEnd={`url(#${mScreen})`} />
            {/* Barras de pantalla */}
            <line x1="170" y1="68" x2="186" y2="68" stroke="#9E8CFF" strokeWidth="2.2" />
            {/* Carrera limpia de Gabriel al 2.º palo */}
            <path d="M 254 134 Q 246 98 232 68" fill="none" stroke="#C8FF3D" strokeWidth="2.5" markerEnd={`url(#${mPrimary})`} />

            <PlayerNode x={180} y={36} label="ARQ" tone="keeper" />
            <PlayerNode x={24} y={34} label="RI" sub="Rice" tone="taker" />
            <PlayerNode x={164} y={108} label="TR" sub="Trossard" tone="screen" />
            <PlayerNode x={198} y={110} label="SL" sub="Saliba" tone="screen" />
            <PlayerNode x={256} y={140} label="GA" sub="Gabriel" tone="primary" />
          </g>
        )}

        {/* Rutina 4: Crystal Palace — En espejo desde derecha, Saka a Gabriel y rebote en Henderson */}
        {routineId === "arsenal-cry-02" && (
          <g>
            {/* Zona objetivo 2.º palo en espejo (izq del arco) + rebote en Henderson */}
            <ellipse cx="132" cy="60" rx="22" ry="14" fill="#C8FF3D" opacity="0.15" stroke="#C8FF3D" strokeDasharray="3 2" strokeWidth="0.9" />
            <ellipse cx="176" cy="40" rx="16" ry="10" fill="#5CE1E6" opacity="0.15" stroke="#5CE1E6" strokeDasharray="3 2" strokeWidth="0.9" />
            {/* Vuelo balón Saka (der) -> 2.º palo en espejo */}
            <path d="M 336 30 Q 236 8 140 54" fill="none" stroke="#F5C451" strokeWidth="2.1" strokeDasharray="5 3" markerEnd={`url(#${mBall})`} />
            {/* Arrastres / fijaciones en espejo */}
            <path d="M 206 102 Q 218 80 226 62" fill="none" stroke="#9E8CFF" strokeWidth="1.8" markerEnd={`url(#${mScreen})`} />
            <path d="M 172 94 Q 176 74 178 56" fill="none" stroke="#9E8CFF" strokeWidth="1.8" markerEnd={`url(#${mScreen})`} />
            <line x1="170" y1="58" x2="186" y2="58" stroke="#9E8CFF" strokeWidth="2.2" />
            {/* Carrera limpia de Gabriel al 2.º palo en espejo */}
            <path d="M 104 134 Q 114 98 128 68" fill="none" stroke="#C8FF3D" strokeWidth="2.5" markerEnd={`url(#${mPrimary})`} />
            {/* Remate / rebote sobre Henderson */}
            <path d="M 138 56 Q 158 46 170 40" fill="none" stroke="#5CE1E6" strokeWidth="2" strokeDasharray="3 2" markerEnd={`url(#${mSecond})`} />

            <PlayerNode x={178} y={36} label="HE" sub="Henderson" tone="keeper" />
            <PlayerNode x={336} y={34} label="SA" sub="Saka" tone="taker" />
            <PlayerNode x={206} y={108} label="A1" sub="Arrastre" tone="screen" />
            <PlayerNode x={172} y={100} label="FJ" sub="Fijador" tone="screen" />
            <PlayerNode x={102} y={140} label="GA" sub="Gabriel" tone="primary" />
          </g>
        )}
      </svg>

      {/* Leyenda */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#9AB3A4]">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block w-3 h-0.5 bg-[#F5C451]" /> Envío balón
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block w-3 h-0.5 bg-[#C8FF3D]" /> Carrera principal
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block w-3 h-0.5 bg-[#9E8CFF]" /> Arrastres / pantallas
        </span>
        {(routineId === "arsenal-mun-02" || routineId === "arsenal-cry-02") && (
          <span className="inline-flex items-center gap-1">
            <span className="inline-block w-3 h-0.5 bg-[#5CE1E6]" /> 2.ª jugada / rebote
          </span>
        )}
      </div>
    </div>
  );
}
