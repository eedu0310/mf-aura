"use client";

import { useEffect } from "react";
import { avisar } from "@/lib/dialogo";
import { cardDoLink, EVENTO_IR_PARA_CARD, type CardDoMeuDia } from "@/lib/ir-para-card";

/** Os cards buscam os dados depois que a tela abre: espera até este tempo. */
const ESPERA_MS = 6000;

/**
 * Leva a pessoa ao card que o aviso pediu (veja src/lib/ir-para-card.ts).
 * Fica no FIM do Meu Dia: os cards precisam já estar escutando o pedido.
 */
export function IrParaCard() {
  useEffect(() => {
    let relogio: number | undefined;

    function ir(card: CardDoMeuDia) {
      window.clearInterval(relogio);
      window.dispatchEvent(new CustomEvent(EVENTO_IR_PARA_CARD, { detail: card }));
      const inicio = Date.now();
      relogio = window.setInterval(() => {
        const el = document.getElementById(card);
        // Card sem nada para mostrar fica escondido (altura zero).
        if (el && el.offsetHeight > 0) {
          window.clearInterval(relogio);
          mostrar(el);
        } else if (Date.now() - inicio > ESPERA_MS) {
          window.clearInterval(relogio);
          limparEndereco();
          avisar("Tudo em dia: não há nada pendente neste aviso.", "info");
        }
      }, 150);
    }

    function mostrar(el: HTMLElement) {
      // Depois que o Next termina de gravar o endereço do clique; antes disso
      // ele recoloca o "#card".
      window.setTimeout(limparEndereco, 1500);
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.animate(
        [{ boxShadow: "0 0 0 3px var(--aura-petrol-500)" }, { boxShadow: "0 0 0 3px var(--aura-petrol-500)", offset: 0.7 }, { boxShadow: "0 0 0 3px transparent" }],
        { duration: 3000 },
      );
    }

    // Sem isto, recarregar a página rolaria para o card de novo.
    function limparEndereco() {
      if (cardDoLink(window.location.pathname + window.location.hash)) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
    }

    function peloEndereco() {
      const card = cardDoLink(window.location.pathname + window.location.hash);
      if (card) ir(card);
    }

    // Clique num aviso com o Meu Dia já aberto: o endereço quase não muda e a
    // tela não é montada de novo, então o pedido vem do próprio clique.
    function aoClicar(e: MouseEvent) {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]");
      const card = cardDoLink(link?.getAttribute("href"));
      if (card) ir(card);
    }

    peloEndereco();
    document.addEventListener("click", aoClicar, true);
    // Aviso do celular com o app já aberto no Meu Dia.
    window.addEventListener("hashchange", peloEndereco);
    return () => {
      window.clearInterval(relogio);
      document.removeEventListener("click", aoClicar, true);
      window.removeEventListener("hashchange", peloEndereco);
    };
  }, []);

  return null;
}
