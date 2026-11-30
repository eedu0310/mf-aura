"use client";

import { useEffect, useState } from "react";
import { Building2, Check } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { AmostraPaleta } from "@/components/amostra-paleta";
import { PALETAS, guardarPaletaPessoal, lerPaletaPessoal, type IdPaleta, type Paleta } from "@/lib/aparencia";

/**
 * Configurações › Aparência: a paleta de cada pessoa (30/11/2026: "dê opção
 * de os vendedores escolherem os temas também").
 *
 * "Da empresa" segue o que o gestor escolheu, com as datas comemorativas.
 * Escolher uma paleta aqui vale só para a própria pessoa, neste aparelho (como
 * o claro/escuro), e fica separada por usuário: no computador da loja, cada
 * vendedor que entra vê a cor dele.
 */
export function PaletaPessoal() {
  const [usuario, setUsuario] = useState<string | null>(null);
  const [escolhida, setEscolhida] = useState<IdPaleta | null>(null);

  useEffect(() => {
    let vivo = true;
    void getSupabaseBrowserClient()
      ?.auth.getSession()
      .then(({ data }) => {
        if (!vivo) return;
        const id = data.session?.user.id ?? null;
        setUsuario(id);
        setEscolhida(lerPaletaPessoal(id));
      });
    return () => {
      vivo = false;
    };
  }, []);

  function escolher(p: IdPaleta | null) {
    if (!usuario) return;
    guardarPaletaPessoal(usuario, p);
    setEscolhida(p);
  }

  const fixas = PALETAS.filter((p) => !p.comemorativa);
  const especiais = PALETAS.filter((p) => p.comemorativa);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => escolher(null)}
        disabled={!usuario}
        aria-pressed={escolhida === null}
        className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
          escolhida === null ? "border-aura-petrol-500 ring-2 ring-aura-petrol-500/30" : "border-aura-mist hover:border-aura-petrol-300"
        }`}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-aura-petrol-50 text-aura-petrol-600">
          <Building2 size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-sm font-medium text-aura-graphite">
            {escolhida === null && <Check size={14} className="text-aura-petrol-600" />}
            Da empresa
          </span>
          <span className="block text-xs text-aura-graphite-soft">
            A cor que o gestor escolheu, com as datas comemorativas (Natal, Outubro Rosa...)
          </span>
        </span>
      </button>

      <Grupo titulo="Paletas" paletas={fixas} escolhida={escolhida} aoEscolher={escolher} desligado={!usuario} />
      <Grupo titulo="Datas comemorativas" paletas={especiais} escolhida={escolhida} aoEscolher={escolher} desligado={!usuario} />
    </div>
  );
}

function Grupo({
  titulo,
  paletas,
  escolhida,
  aoEscolher,
  desligado,
}: {
  titulo: string;
  paletas: Paleta[];
  escolhida: IdPaleta | null;
  aoEscolher: (p: IdPaleta) => void;
  desligado: boolean;
}) {
  return (
    <div>
      <p className="mb-2 mt-1 text-xs font-medium uppercase tracking-wider text-aura-graphite-soft">{titulo}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {paletas.map((p) => {
          const ativa = escolhida === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => aoEscolher(p.id)}
              disabled={desligado}
              aria-pressed={ativa}
              title={p.descricao}
              className={`rounded-xl border p-1.5 text-left transition ${
                ativa ? "border-aura-petrol-500 ring-2 ring-aura-petrol-500/30" : "border-aura-mist hover:border-aura-petrol-300"
              }`}
            >
              <AmostraPaleta p={p} altura="h-11" />
              <p className="mt-1.5 flex items-center gap-1 truncate px-0.5 text-xs font-medium text-aura-graphite">
                {ativa && <Check size={12} className="shrink-0 text-aura-petrol-600" />}
                {p.nome}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
