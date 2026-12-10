/**
 * Acento visual por partido. Solo estilo: no toca datos ni metadatos de clips.
 * Se aplica con el atributo data-match en la tarjeta/encabezado correspondiente.
 */
export function matchAccent(matchId: string | undefined | null): string {
  switch (matchId) {
    case "m-argentina-benin-2026-10-06":
      return "arg";
    case "m-brentford-chelsea-2026-09-18":
      return "che";
    default:
      return "sample";
  }
}

/** Separa "Argentina 3-0 Benín (6 oct 2026)" en nombre y fecha. Solo texto de presentación. */
export function splitMatchLabel(label: string): { name: string; date: string | null } {
  const m = label.match(/^(.*?)\s*\(([^)]*\d{4}[^)]*)\)\s*$/);
  if (m) return { name: m[1].trim(), date: m[2].trim() };
  return { name: label, date: null };
}
