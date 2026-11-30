import type { Paleta } from "@/lib/aparencia";

/** Miniatura de uma paleta (metade clara, metade escura) para os cartões de escolha. */
export function AmostraPaleta({ p, altura = "h-16" }: { p: Paleta; altura?: string }) {
  return (
    <div className={`flex ${altura} overflow-hidden rounded-lg border border-aura-mist`}>
      {[p.claro, p.escuro].map((a, i) => (
        <div key={i} className="flex flex-1" style={{ background: a.fundo }}>
          <div className="flex w-[38%] flex-col gap-1 p-1.5" style={{ background: a.menu }}>
            <span className="h-1.5 w-3/4 rounded-full" style={{ background: a.menuTexto, opacity: 0.5 }} />
            <span className="h-2.5 w-full rounded" style={{ background: a.acento }} />
            <span className="h-1.5 w-2/3 rounded-full" style={{ background: a.menuTexto, opacity: 0.35 }} />
          </div>
          <div className="flex flex-1 flex-col justify-end gap-1 p-1.5">
            <span className="h-1.5 w-1/2 rounded-full" style={{ background: a.menuTexto, opacity: 0.18 }} />
            <span className="h-3 w-3/5 rounded" style={{ background: a.acento }} />
          </div>
        </div>
      ))}
    </div>
  );
}
