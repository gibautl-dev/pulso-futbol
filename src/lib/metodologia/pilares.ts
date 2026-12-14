// Perfil del arquero/a por pilares (metodología del Departamento de Arqueros/as).
// Estructura y escala solamente: no hay puntajes reales de ningún jugador en este archivo.

export type PilarId = "tactico" | "tecnico" | "mental" | "fisico";

export interface Atributo {
  id: string;
  label: string;
}
export interface GrupoAtributos {
  label: string | null;
  atributos: Atributo[];
}
export interface Pilar {
  id: PilarId;
  label: string;
  grupos: GrupoAtributos[];
}

const a = (id: string, label: string): Atributo => ({ id, label });

export const PILARES: Pilar[] = [
  {
    id: "tactico",
    label: "Táctico",
    grupos: [
      {
        label: "Adversario en posesión del balón",
        atributos: [
          a("ubicacion_bisectriz", "Ubicación en bisectriz"),
          a("ubicacion_estrategia", "Ubicación en estrategia"),
          a("defender_arco", "Defender el arco"),
          a("orientacion_def", "Orientación (perfil)"),
          a("defender_espacio", "Defender el espacio (anticipación)"),
        ],
      },
      {
        label: "Equipo en posesión del balón",
        atributos: [
          a("inicio_juego", "Inicio del juego"),
          a("saques_tac", "Saques"),
          a("continuidad_juego", "Continuidad del juego"),
          a("fundamentos", "Fundamentos"),
          a("orientacion_of", "Orientación (perfil)"),
        ],
      },
      { label: "Transiciones", atributos: [a("transiciones", "Defensa-ataque / ataque-defensa")] },
    ],
  },
  {
    id: "tecnico",
    label: "Técnico",
    grupos: [
      {
        label: null,
        atributos: [
          a("remates", "Remates"),
          a("saques_tec", "Saques"),
          a("duelos", "Duelos"),
          a("centros", "Centros"),
          a("juego_pies", "Juegos con los pies"),
          a("abp", "ABP"),
        ],
      },
    ],
  },
  {
    id: "mental",
    label: "Mental",
    grupos: [
      {
        label: null,
        atributos: [
          a("resiliente", "Resiliente"),
          a("autopercepcion", "Auto-percepción"),
          a("concentracion", "Concentración-atención"),
          a("comunicacion", "Comunicación"),
          a("autoconfianza", "Autoconfianza"),
          a("liderazgo", "Liderazgo"),
          a("gestion_emocional", "Gestión emocional"),
        ],
      },
    ],
  },
  {
    id: "fisico",
    label: "Físico / condición física",
    grupos: [
      {
        label: null,
        atributos: [
          a("fuerte", "Fuerte"),
          a("coordinado", "Coordinado"),
          a("veloz", "Veloz"),
          a("flexible", "Flexible"),
          a("agil", "Ágil"),
          a("envergadura", "Envergadura - talla"),
        ],
      },
    ],
  },
];

export const ATRIBUTOS: Atributo[] = PILARES.flatMap((p) => p.grupos.flatMap((g) => g.atributos));

export const ESCALA_MAX = 5;
export const ESCALA_PASO = 0.5;

export const CATEGORIAS = [
  { id: "mayor_m", label: "Mayor masculino" },
  { id: "sub23_m", label: "Sub 23 masculino" },
  { id: "sub20_m", label: "Sub 20 masculino" },
  { id: "sub17_15_m", label: "Sub 17-15 masculino" },
  { id: "mayor_f", label: "Mayor femenino" },
  { id: "sub20_f", label: "Sub 20 femenino" },
  { id: "sub17_15_f", label: "Sub 17-15 femenino" },
] as const;
export type CategoriaId = (typeof CATEGORIAS)[number]["id"];

/** Redondea a la escala (hasta 5, pasos de 0,5). */
export function aEscala(v: number): number {
  return Math.min(ESCALA_MAX, Math.max(0, Math.round(v / ESCALA_PASO) * ESCALA_PASO));
}

export function fmtPuntaje(v: number | null | undefined): string {
  return v == null ? "—" : v.toFixed(1).replace(".", ",").replace(",0", "");
}

// ---------- Datos de MUESTRA (solo arqueros genéricos de muestra) ----------
// Valores ilustrativos generados para los arqueros genéricos "Arquero #1" y "Arquero #12".
// No representan a ninguna persona real ni salen de la presentación.
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const SAMPLE_PROFILE_PLAYERS = ["gk-1", "gk-12"];

export function sampleObservado(playerId: string): Record<string, number> | null {
  if (!SAMPLE_PROFILE_PLAYERS.includes(playerId)) return null;
  const out: Record<string, number> = {};
  for (const at of ATRIBUTOS) out[at.id] = aEscala(3 + (hash(playerId + ":" + at.id) % 5) * 0.5);
  return out;
}
