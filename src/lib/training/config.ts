// Sin dependencias de Node: lo usa también el proxy.
function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

/** Modo local de prueba (solo en la máquina de desarrollo): datos y archivos desde una carpeta. */
export function trainingLocalDir(): string {
  return env("TRAINING_LOCAL_DIR");
}

/**
 * Variables que faltan para servir Entrenamiento. Si falta alguna, las rutas
 * /entrenamiento y /api/entrenamiento no sirven nada (503).
 */
export function trainingConfigMissing(): string[] {
  const missing: string[] = [];
  if (!env("DEMO_PASSWORD")) missing.push("DEMO_PASSWORD");
  if (!trainingLocalDir()) {
    if (!env("SUPABASE_URL")) missing.push("SUPABASE_URL");
    if (!env("SUPABASE_SERVICE_KEY")) missing.push("SUPABASE_SERVICE_KEY");
  }
  return missing;
}

export const TRAINING_PENDING_MESSAGE =
  "Entrenamiento: configuración pendiente. Esta sección no se sirve sin contraseña de la demo y acceso privado a los videos.";
