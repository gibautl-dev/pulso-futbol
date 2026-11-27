import Link from "next/link";
import { AppShell } from "@/components/AppShell";

export default function RivalesPage() {
  return (
    <AppShell crumb="Rivales" crumbCurrent="Próxima fase" path="/rivales" variant="rail">
      <h1 className="text-[21px] font-bold tracking-tight">Análisis de rivales</h1>
      <p className="font-display text-[17px] text-[#C9C3FF] mt-2 max-w-xl">
        Esta vista queda para una fase siguiente. La demo Fase 1 se concentra en arqueros y pelota parada.
      </p>
      <div className="card p-5 mt-2 max-w-xl text-[13px] text-[#C4C4CF] leading-relaxed">
        Acá va a vivir la lectura de patrones tácticos y de pelota parada del rival. Por ahora podés trabajar las
        situaciones a favor y en contra desde la biblioteca de clips.
      </div>
      <Link href="/clips?category=pelota_parada" className="cta self-start">
        Ver pelota parada etiquetada →
      </Link>
    </AppShell>
  );
}
