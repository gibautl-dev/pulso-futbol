import { promises as fs } from "node:fs";
import { PILOT_NO_STORE, requirePilotAuth } from "@/lib/pelota-parada/piloto-auth";
import { getPilotEventByCode, resolveClipAbsolutePath } from "@/lib/pelota-parada/piloto-store";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = requirePilotAuth(req);
  if (denied) return denied;

  const { id } = await context.params;
  const event = await getPilotEventByCode(id);
  if (!event) {
    return new Response("Clip no encontrado", { status: 404, headers: PILOT_NO_STORE });
  }

  const fullPath = await resolveClipAbsolutePath(event.clip_path);
  if (!fullPath) {
    return new Response("Archivo de clip no disponible", { status: 404, headers: PILOT_NO_STORE });
  }

  try {
    const stat = await fs.stat(fullPath);
    const total = stat.size;
    const range = req.headers.get("range");

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match) {
        return new Response("Rango inválido", {
          status: 416,
          headers: { "Content-Range": `bytes */${total}`, ...PILOT_NO_STORE },
        });
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= total || end < start) {
        return new Response("Rango fuera de límites", {
          status: 416,
          headers: { "Content-Range": `bytes */${total}`, ...PILOT_NO_STORE },
        });
      }
      const chunkSize = end - start + 1;
      const fh = await fs.open(fullPath, "r");
      try {
        const buf = Buffer.allocUnsafe(chunkSize);
        const { bytesRead } = await fh.read(buf, 0, chunkSize, start);
        const slice = bytesRead === chunkSize ? buf : buf.subarray(0, bytesRead);
        return new Response(new Uint8Array(slice), {
          status: 206,
          headers: {
            "Content-Type": "video/mp4",
            "Content-Range": `bytes ${start}-${start + slice.length - 1}/${total}`,
            "Accept-Ranges": "bytes",
            "Content-Length": String(slice.length),
            ...PILOT_NO_STORE,
          },
        });
      } finally {
        await fh.close();
      }
    }

    const data = await fs.readFile(fullPath);
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Accept-Ranges": "bytes",
        "Content-Length": String(data.length),
        ...PILOT_NO_STORE,
      },
    });
  } catch (e) {
    console.error("piloto clip GET", e instanceof Error ? e.message : e);
    return new Response("Error leyendo clip", { status: 500, headers: PILOT_NO_STORE });
  }
}
