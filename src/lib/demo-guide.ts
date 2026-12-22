import {
  ARSENAL_CORNER_IDEAS,
  ARSENAL_IDEA_BY_ID,
  DEFENSIVE_PATTERN_OPTIONS,
  type ArsenalCornerId,
} from "@/lib/pelota-parada/arsenal-ideas";

/**
 * Guías de demo para «Preguntale a Pulso Fútbol».
 * Respuestas SIEMPRE determinísticas (no pasan por el modelo), armadas solo con
 * contenido público de la demo que ya está en el repo: rutinas de Arsenal con
 * referencias oficiales, ejemplos hipotéticos sujetos al CT, plantilla de sesión
 * y flujos con datos de muestra. No usan datos privados ni atribuyen tendencias
 * reales a rivales.
 */

export interface GuideLink {
  href: string;
  label: string;
  external?: boolean;
}

export interface GuideSection {
  heading: string;
  lines: string[];
}

export interface DemoGuide {
  id: string;
  title: string;
  sections: GuideSection[];
  links: GuideLink[];
  rigor: string[];
}

export interface DemoGuideQuestion {
  group: "Arqueros" | "Pelota parada" | "Ideas · Arsenal" | "Sesión de campo";
  question: string;
  guideId: string;
}

export const DEMO_GUIDE_QUESTIONS: DemoGuideQuestion[] = [
  {
    group: "Arqueros",
    question: "¿Cómo comparar dos arqueros de muestra y saltar directo a los clips que explican la diferencia?",
    guideId: "comparar-arqueros",
  },
  {
    group: "Arqueros",
    question: "¿Qué muestran los mapas de zonas de penales y tiros libres?",
    guideId: "mapas-zonas",
  },
  {
    group: "Pelota parada",
    question: "¿Qué tener en cuenta para defender el córner al primer palo y el envío en espejo al segundo palo?",
    guideId: "defender-corners",
  },
  {
    group: "Pelota parada",
    question: "¿Dónde reviso las jugadas de pelota parada de los rivales con salto al segundo exacto?",
    guideId: "rivales-referencias",
  },
  {
    group: "Ideas · Arsenal",
    question: "¿Qué rutinas de córners de Arsenal conviene ensayar contra defensa mixta o en zona?",
    guideId: "arsenal-mixta-zona",
  },
  {
    group: "Ideas · Arsenal",
    question: "¿Qué ejemplos hipotéticos de Argentina hay para ensayar las rutinas de córners de Arsenal?",
    guideId: "arsenal-ejemplos-argentina",
  },
  {
    group: "Sesión de campo",
    question: "Armame una propuesta de sesión de 35 minutos combinando córners de Arsenal y trabajo de arquero",
    guideId: "sesion-35",
  },
];

const HIPOTESIS_AR =
  "Ejemplos ilustrativos hipotéticos para ensayar, sujetos a criterio del CT: no afirman convocatoria ni disponibilidad.";

function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9#]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const idea = (id: ArsenalCornerId) => ARSENAL_IDEA_BY_ID[id];

function routineLine(id: ArsenalCornerId, why?: string): string {
  const r = idea(id);
  return `${r.title} (${r.matchShort}, ${r.dateLabel}): ${r.actionSummary} Video oficial en ${r.videoTimeLabel}.${why ? ` Por qué: ${why}` : ""}`;
}

function routineLinks(ids: ArsenalCornerId[]): GuideLink[] {
  return ids.map((id) => {
    const r = idea(id);
    return { href: r.videoUrl, label: `${r.code} · video oficial (${r.videoTimeLabel})`, external: true };
  });
}

function pattern(id: string) {
  return DEFENSIVE_PATTERN_OPTIONS.find((p) => p.id === id)!;
}

function buildGuide(id: string): DemoGuide | null {
  switch (id) {
    case "comparar-arqueros":
      return {
        id,
        title: "Comparar arqueros y saltar a los clips",
        sections: [
          {
            heading: "Comparación lado a lado (muestra)",
            lines: [
              "En Comparador, la sección «Comparación lado a lado (muestra)» pone frente a frente al Arquero #1 y al Arquero #12: jugadores genéricos con métricas ilustrativas, no estadísticas reales.",
              "Cada métrica tiene un enlace a la biblioteca de clips ya filtrada por esos dos arqueros y por esa acción, así se salta directo a los clips de muestra que explican la diferencia.",
              "El botón «Ver clips» abre todos los clips de muestra de ambos arqueros.",
            ],
          },
          {
            heading: "Arquero real analizado",
            lines: [
              "Arriba del comparador está Dibu (Emiliano Martínez) con clips etiquetados de partidos reales: cada conteo lleva al clip en el segundo exacto.",
              "Lo real y la muestra se muestran por separado y nunca se mezclan en un mismo número.",
            ],
          },
        ],
        links: [
          { href: "/comparador", label: "Abrir Comparador" },
          { href: "/clips?players=gk-1,gk-12&category=arqueros", label: "Clips de muestra · Arquero #1 y #12" },
          { href: "/perfil?id=gk-dibu", label: "Ficha real de Dibu" },
        ],
        rigor: [
          "Arquero #1 y Arquero #12 son datos de muestra. Los clips de Dibu son de partidos reales analizados.",
          "La lectura y la decisión final son del cuerpo técnico.",
        ],
      };
    case "mapas-zonas":
      return {
        id,
        title: "Mapas de zonas de penales y tiros libres",
        sections: [
          {
            heading: "Penales · mapa de arco 3×2",
            lines: [
              "En la Biblioteca de clips, «¿Dónde patearon los penales?» muestra el arco visto desde el arquero (alto/bajo × izquierda/centro/derecha).",
              "Los números en lavanda son penales de muestra. Al hacer clic en una zona se filtran los penales de muestra de esa celda.",
              "El penal real de Messi contra Benín (70:21) figura aparte, sin zona etiquetada: en las tomas disponibles no queda inequívoco el lado y no se adivina. Queda pendiente de definición.",
            ],
          },
          {
            heading: "Tiros libres frontales · mapa con barrera",
            lines: [
              "«¿Adónde van las faltas directas?» muestra el arco con la barrera a la izquierda: sobre la barrera, centro y ángulo del lado del arquero, arriba y abajo.",
              "Cuenta tiros libres frontales de muestra (ilustrativo, no real). Los tiros libres reales no tienen zona etiquetada.",
            ],
          },
        ],
        links: [
          { href: "/clips", label: "Biblioteca de clips · mapas de zonas" },
          { href: "/rivales", label: "Análisis del rival (muestra)" },
        ],
        rigor: [
          "Los mapas son de muestra e ilustrativos; las zonas son una guía y el criterio final es del cuerpo técnico.",
          "No se atribuye ninguna zona al penal real mientras no esté definida.",
        ],
      };
    case "defender-corners": {
      const r1 = idea("arsenal-mun-01");
      const r4 = idea("arsenal-cry-02");
      return {
        id,
        title: "Defender el córner al primer palo y el envío en espejo al segundo palo",
        sections: [
          { heading: `${r1.code} · primer palo (${r1.matchShort})`, lines: [r1.howToDefend] },
          { heading: `${r4.code} · en espejo al segundo palo (${r4.matchShort})`, lines: [r4.howToDefend] },
          {
            heading: "Para ensayar en cancha",
            lines: [
              "Las dos rutinas atacan lados opuestos: conviene practicar la defensa de forma simétrica en ambas esquinas y revisar la comunicación del arquero con el vértice del primer palo.",
              "En el Armador de sesión se pueden sumar como bloques con foco Defensivo o Arquero y una consigna del CT.",
            ],
          },
        ],
        links: [
          { href: "/pelota-parada/ideas#arsenal", label: "Ideas · rutinas de córners de Arsenal" },
          ...routineLinks(["arsenal-mun-01", "arsenal-cry-02"]),
          { href: "/pelota-parada/ideas#sesion-entrenamiento", label: "Armador de sesión de entrenamiento" },
        ],
        rigor: [
          "Las consignas defensivas son notas de la demo sobre rutinas de referencia pública de Arsenal (resúmenes oficiales y análisis de la Premier League), no información táctica interna.",
          "Aplicarlas o ajustarlas es criterio del cuerpo técnico.",
        ],
      };
    }
    case "rivales-referencias":
      return {
        id,
        title: "Jugadas de pelota parada de los rivales",
        sections: [
          {
            heading: "Rivales · referencias por partido",
            lines: [
              "En Pelota parada · Rivales cada jugada figura como referencia con su minuto: las verificadas llevan enlace puntual y estado de confirmación, y el resto queda asociada al resumen del partido.",
              "Cuando no hay un clip público puntual, el visor local por partido permite que el CT elija su propio archivo de video del partido completo y salte al segundo de cada jugada, sin subir nada.",
            ],
          },
        ],
        links: [
          { href: "/pelota-parada/rivales", label: "Pelota parada · Rivales" },
          { href: "/rivales", label: "Análisis del rival (muestra) · informe pre-partido" },
        ],
        rigor: [
          "No se atribuyen tendencias reales a ningún rival: los patrones los define el cuerpo técnico con su propio análisis.",
        ],
      };
    case "arsenal-mixta-zona": {
      const mixta = pattern("man-marking-screens");
      const zona = pattern("near-post-overload");
      return {
        id,
        title: "Rutinas de Arsenal ante defensa mixta o en zona",
        sections: [
          {
            heading: `Defensa mixta · ${mixta.label}`,
            lines: [
              ...mixta.recommendedIds.map((rid) => routineLine(rid, mixta.whyById[rid])),
              mixta.buildConditionalExplanation("el rival"),
            ],
          },
          {
            heading: `Defensa en zona · ${zona.label}`,
            lines: [
              ...zona.recommendedIds.map((rid) => routineLine(rid, zona.whyById[rid])),
              zona.buildConditionalExplanation("el rival"),
            ],
          },
          {
            heading: "Cómo probarlo en Ideas",
            lines: [
              "En el recomendador de Ideas se elige el patrón defensivo observado y el rival como contexto; la explicación siempre es condicional («si el cuerpo técnico observa…»).",
            ],
          },
        ],
        links: [
          { href: "/pelota-parada/ideas#arsenal", label: "Ideas · rutinas y recomendador" },
          ...routineLinks(["arsenal-cry-01", "arsenal-cry-02", "arsenal-mun-01", "arsenal-mun-02"]),
        ],
        rigor: [
          "Las recomendaciones son hipótesis de ensayo condicionadas al patrón que observe el CT; no describen cómo defiende ningún rival real.",
          "Las rutinas son referencias públicas de Arsenal.",
        ],
      };
    }
    case "arsenal-ejemplos-argentina":
      return {
        id,
        title: "Ejemplos hipotéticos por rol para Argentina",
        sections: [
          {
            heading: "Una hipótesis por rutina",
            lines: ARSENAL_CORNER_IDEAS.map(
              (r) => `${r.code} · ${r.title.replace(/^Rutina \d+ · /, "")}: ${r.argentinaAdaptation.illustrativeExample}`,
            ),
          },
          {
            heading: "Perfiles por rol",
            lines: [
              "Cada ficha también describe los perfiles por rol (ejecutante, arrastres, anticipo o cabeceador, cobertura) sin asignar nombres obligatorios.",
            ],
          },
        ],
        links: [{ href: "/pelota-parada/ideas#arsenal", label: "Ideas · rutinas con ejemplos hipotéticos" }],
        rigor: [HIPOTESIS_AR, "La asignación de roles y nombres es decisión exclusiva del cuerpo técnico."],
      };
    case "sesion-35":
      return {
        id,
        title: "Propuesta de sesión de 35 minutos (borrador de ejemplo)",
        sections: [
          {
            heading: "Plantilla de ensayo · 3 bloques · 35 min",
            lines: [
              `Bloque 1 · 15 min · Ofensivo · ${idea("arsenal-mun-01").title}: «Trabajar salida del arquero al 1.er palo».`,
              `Bloque 2 · 10 min · Mixto · ${idea("arsenal-cry-01").title}: «Arrastres y llegada liberada al segundo palo».`,
              "Bloque 3 · 10 min · Arquero · Bloque libre de arqueros: «Juego con los pies y distribución bajo presión».",
              "Distribución: Ofensivo 15 min · Mixto 10 min · Arquero 10 min · total 35 min.",
            ],
          },
          {
            heading: "Cómo cargarla y ajustarla",
            lines: [
              "En el Armador de sesión, «Cargar plantilla de ensayo» arma estos 3 bloques. También se pueden traer las rutinas guardadas en Ideas.",
              "Se puede reordenar, cambiar duración (5 a 30 min), foco (Ofensivo, Defensivo, Arquero, Mixto) y consigna; después copiar el plan en texto o imprimirlo / guardarlo en PDF.",
              "El borrador queda en el navegador y no modifica los favoritos guardados.",
            ],
          },
        ],
        links: [
          { href: "/pelota-parada/ideas#sesion-entrenamiento", label: "Armador de sesión de entrenamiento" },
          { href: "/pelota-parada/ideas#arsenal", label: "Ideas · rutinas de córners de Arsenal" },
        ],
        rigor: [
          "Es una plantilla de ensayo (borrador de ejemplo) e hipótesis sujeta a criterio del CT; no es una planificación oficial.",
        ],
      };
    default:
      return null;
  }
}

function detectGuideId(query: string): string | null {
  const q = fold(query);
  if (!q) return null;
  const exact = DEMO_GUIDE_QUESTIONS.find((d) => fold(d.question) === q);
  if (exact) return exact.guideId;
  const has = (...words: string[]) => words.every((w) => q.includes(w));
  const any = (...words: string[]) => words.some((w) => q.includes(w));

  if (any("sesion", "plantilla de ensayo") && any("35", "armar", "armame", "propuesta", "plantilla", "sesion de campo")) {
    return "sesion-35";
  }
  if (has("arsenal") && any("ejemplo", "hipotet", "por rol", "nominal")) return "arsenal-ejemplos-argentina";
  if (has("arsenal") && any("mixta", "mixt", "zona", "recomend", "conviene", "ensayar")) return "arsenal-mixta-zona";
  if (any("mapa") && any("penal", "tiro libre", "tiros libres", "zona")) return "mapas-zonas";
  if (any("defend") && has("primer palo") && any("espejo", "segundo palo")) return "defender-corners";
  if (any("compar") && any("arquero")) return "comparar-arqueros";
  if (any("rival") && has("pelota parada") && any("segundo exacto", "donde reviso", "referencia")) return "rivales-referencias";
  return null;
}

export function matchDemoGuide(query: string): DemoGuide | null {
  const id = detectGuideId(query);
  return id ? buildGuide(id) : null;
}

export function guideToText(g: DemoGuide): string {
  const parts: string[] = [g.title];
  for (const s of g.sections) parts.push(`${s.heading}: ${s.lines.join(" ")}`);
  parts.push(...g.rigor);
  return parts.join("\n");
}
