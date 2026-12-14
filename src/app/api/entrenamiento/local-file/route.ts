import { promises as fs } from "node:fs";
import path from "node:path";
import { trainingGuard } from "@/lib/training/guard";
import { trainingLocalDir } from "@/lib/training/config";

export const dynamic = "force-dynamic";

// Solo para pruebas en la máquina de desarrollo (TRAINING_LOCAL_DIR). En Render no existe esa variable → 404.
export async function GET(req: Request) {
  const blocked = trainingGuard();
  if (blocked) return blocked;
  const dir = trainingLocalDir();
  if (!dir) return new Response("No encontrado", { status: 404 });
  const p = new URL(req.url).searchParams.get("p") ?? "";
  const root = path.resolve(dir, "files");
  const full = path.resolve(root, p);
  if (!full.startsWith(root + path.sep)) return new Response("No encontrado", { status: 404 });
  try {
    const data = await fs.readFile(full);
    const type = full.endsWith(".mp4") ? "video/mp4" : "image/jpeg";
    const range = req.headers.get("range");
    if (range && type === "video/mp4") {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      const start = m && m[1] ? Number(m[1]) : 0;
      const end = m && m[2] ? Math.min(Number(m[2]), data.length - 1) : data.length - 1;
      return new Response(data.subarray(start, end + 1), {
        status: 206,
        headers: { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${data.length}`, "Accept-Ranges": "bytes", "Content-Length": String(end - start + 1) },
      });
    }
    return new Response(data, { headers: { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=600" } });
  } catch {
    return new Response("No encontrado", { status: 404 });
  }
}
