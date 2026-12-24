"use client";

import { useEffect } from "react";

// En móvil el menú lateral es una tira horizontal: deja a la vista el bloque del módulo activo
// para que se vea de entrada en qué módulo y sección está el usuario.
export function SideActiveScroll({ path }: { path: string }) {
  useEffect(() => {
    const side = document.querySelector<HTMLElement>(".side.side-modules");
    if (!side || side.scrollWidth <= side.clientWidth) return;
    const target =
      side.querySelector<HTMLElement>(".nav-item.on") ?? side.querySelector<HTMLElement>(".nav-mod.active");
    if (!target) return;
    const s = side.getBoundingClientRect();
    // Deja a la vista el encabezado del bloque del módulo activo (el ítem activo se resalta dentro del bloque).
    const block = (target.closest(".nav-mod") as HTMLElement | null) ?? target;
    side.scrollLeft += block.getBoundingClientRect().left - s.left - 10;
  }, [path]);
  return null;
}
