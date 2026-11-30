"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  EVENTO_APARENCIA,
  EVENTO_PALETA_PESSOAL,
  aplicarAparencia,
  definirUsuarioDaAparencia,
  normalizarAparencia,
  paletaDoDia,
  paletaFinal,
  type ConfigAparencia,
  type IdFundo,
  type IdPaleta,
} from "@/lib/aparencia";
import { ROTAS_SEM_PALETA, ROTAS_SEMPRE_CLARAS } from "@/lib/tema-script";
import { instalarRedeResiliente } from "@/lib/rede";

// Instala ao carregar o módulo (antes de qualquer tela buscar dados): este
// componente está no layout raiz, então o módulo carrega em toda página.
// Ver src/lib/rede.ts.
if (typeof window !== "undefined") instalarRedeResiliente();

/**
 * Aplica a aparência que o gestor escolheu (paleta e fundo do pipeline).
 *
 * O script do <head> já pôs a última aparência guardada no navegador, para a
 * tela não abrir na cor antiga. Aqui busca a escolha atual no banco (e a data
 * comemorativa do dia), aplica e guarda. A tela de Aparência do gestor manda
 * o evento EVENTO_APARENCIA para pré-visualizar sem salvar.
 *
 * As páginas que o cliente abre (formulário, landing, avaliação) ficam com o
 * visual original da marca, como já acontece com o tema escuro.
 *
 * Se a pessoa escolheu uma paleta só para ela (Configurações), essa vence a
 * da empresa — ver paletaFinal em src/lib/aparencia.ts.
 */
export function AparenciaDoSistema() {
  const caminho = usePathname();
  const publica = ROTAS_SEMPRE_CLARAS.test(caminho ?? "") || ROTAS_SEM_PALETA.test(caminho ?? "");
  const configRef = useRef<ConfigAparencia | null>(null);

  useEffect(() => {
    if (publica) {
      delete document.documentElement.dataset.paleta;
      delete document.documentElement.dataset.fundoPipeline;
      return;
    }
    let vivo = true;
    (async () => {
      const sb = getSupabaseBrowserClient();
      if (!sb) return;
      const { data: sessao } = await sb.auth.getSession();
      definirUsuarioDaAparencia(sessao.session?.user.id ?? null);
      const { data, error } = await sb
        .from("aparencia_config")
        .select("paleta, fundo_pipeline, agenda")
        .eq("id", true)
        .maybeSingle();
      // Sem login ou sem a tabela: fica com o que estava guardado.
      if (!vivo || error || !data) return;
      const config = normalizarAparencia(data);
      configRef.current = config;
      aplicarAparencia(paletaFinal(paletaDoDia(config).paleta), config.fundoPipeline);
    })();
    return () => {
      vivo = false;
    };
  }, [publica]);

  useEffect(() => {
    function aoMudar(e: Event) {
      const d = (e as CustomEvent<{ paleta: IdPaleta; fundo: IdFundo; guardar?: boolean }>).detail;
      if (d) aplicarAparencia(d.paleta, d.fundo, d.guardar ?? false);
    }
    // A pessoa trocou a paleta dela em Configurações: aplica na hora.
    function aoMudarPessoal() {
      const c = configRef.current;
      const html = document.documentElement;
      const daEmpresa = c ? paletaDoDia(c).paleta : "aura";
      const fundo = c ? c.fundoPipeline : ((html.dataset.fundoPipeline as IdFundo | undefined) ?? "liso");
      aplicarAparencia(paletaFinal(daEmpresa), fundo);
    }
    window.addEventListener(EVENTO_APARENCIA, aoMudar);
    window.addEventListener(EVENTO_PALETA_PESSOAL, aoMudarPessoal);
    return () => {
      window.removeEventListener(EVENTO_APARENCIA, aoMudar);
      window.removeEventListener(EVENTO_PALETA_PESSOAL, aoMudarPessoal);
    };
  }, []);

  return null;
}
