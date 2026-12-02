"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { decidirAtualizacao } from "@/lib/atualizacao-regras";

/**
 * Mantém o navegador e o app instalado (PWA) na versão que está no ar.
 *
 * Por quê: quem deixa o AURA aberto dias seguidos (o MacBook do Alexandre,
 * 21/10) continuava rodando a versão do dia em que abriu — e vendedor leigo
 * não sabe fechar e abrir o app (02/12/2026, o Alexsander ainda via a janela
 * cinza antiga).
 *
 * Como: pergunta ao servidor qual versão está no ar ao abrir, ao voltar para o
 * app, ao trocar de tela, ao reconectar e a cada 2 minutos. Se mudou, a regra
 * (src/lib/atualizacao-regras.ts) decide: recarrega sozinho quando ninguém é
 * interrompido, ou mostra a faixa "Atualizar agora" enquanto a pessoa digita
 * ou está com uma janela aberta. Também pede ao navegador o service worker novo.
 */
const MINHA_VERSAO = process.env.NEXT_PUBLIC_VERSAO ?? "";
const DOIS_MINUTOS = 2 * 60 * 1000;

async function versaoNoAr(): Promise<string | null> {
  try {
    const res = await fetch("/api/versao", { cache: "no-store" });
    if (!res.ok) return null;
    const j = await res.json();
    return typeof j.versao === "string" ? j.versao : null;
  } catch {
    return null;
  }
}

/**
 * Trava contra recarregar em laço: se o servidor anunciar uma versão que o
 * código recarregado não tem (deploy pela metade, cache no caminho), a página
 * recarregaria para sempre. Uma recarga automática por versão anunciada, a
 * cada 10 minutos; depois disso só a faixa.
 */
const CHAVE_RECARGA = "aura-recarga-automatica";
function podeRecarregarSozinho(versao: string): boolean {
  try {
    const r = JSON.parse(sessionStorage.getItem(CHAVE_RECARGA) || "{}") as { versao?: string; em?: number };
    return !(r.versao === versao && r.em && Date.now() - r.em < 10 * 60_000);
  } catch {
    return true;
  }
}
function anotarRecarga(versao: string) {
  try {
    sessionStorage.setItem(CHAVE_RECARGA, JSON.stringify({ versao, em: Date.now() }));
  } catch {
    /* sem sessionStorage: segue */
  }
}

function temJanelaAberta(): boolean {
  return !!document.querySelector('[role="dialog"], [aria-modal="true"]');
}

export function AtualizadorDeVersao() {
  const [novaVersao, setNovaVersao] = useState(false);
  const versaoMudou = useRef(false);
  const versaoAnunciada = useRef("");
  const ultimaDigitacao = useRef(0);
  const caminho = usePathname();
  const primeiroCaminho = useRef(true);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !MINHA_VERSAO) return;

    async function conferir(motivo: "voltou" | "trocou-de-tela" | "relogio" | "abriu") {
      void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
      if (!versaoMudou.current) {
        const noAr = await versaoNoAr();
        if (!noAr || noAr === MINHA_VERSAO) return;
        versaoMudou.current = true;
        versaoAnunciada.current = noAr;
      }
      const decisao = decidirAtualizacao({
        versaoMudou: true,
        motivo,
        msDesdeUltimaDigitacao: Date.now() - ultimaDigitacao.current,
        temJanelaAberta: temJanelaAberta(),
      });
      if (decisao === "recarregar" && podeRecarregarSozinho(versaoAnunciada.current)) {
        anotarRecarga(versaoAnunciada.current);
        window.location.reload();
      } else if (decisao !== "nada") setNovaVersao(true);
    }

    function aoDigitar() {
      ultimaDigitacao.current = Date.now();
    }
    function aoMudarVisibilidade() {
      if (document.visibilityState === "visible") void conferir("voltou");
    }
    // Volta do "cache de página" do Safari/iPhone sem recarregar nada.
    function aoMostrarPagina(e: PageTransitionEvent) {
      if (e.persisted) void conferir("voltou");
    }
    function aoReconectar() {
      void conferir("voltou");
    }

    void conferir("abriu");
    const relogio = window.setInterval(() => void conferir("relogio"), DOIS_MINUTOS);
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("pageshow", aoMostrarPagina);
    window.addEventListener("online", aoReconectar);
    document.addEventListener("input", aoDigitar, true);
    document.addEventListener("keydown", aoDigitar, true);
    return () => {
      window.clearInterval(relogio);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("pageshow", aoMostrarPagina);
      window.removeEventListener("online", aoReconectar);
      document.removeEventListener("input", aoDigitar, true);
      document.removeEventListener("keydown", aoDigitar, true);
    };
  }, []);

  // Trocou de tela com versão nova esperando: abre a tela já na versão nova.
  useEffect(() => {
    if (primeiroCaminho.current) {
      primeiroCaminho.current = false;
      return;
    }
    if (versaoMudou.current && podeRecarregarSozinho(versaoAnunciada.current)) {
      anotarRecarga(versaoAnunciada.current);
      window.location.reload();
    }
  }, [caminho]);

  if (!novaVersao) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-3 bg-aura-petrol-700 px-4 py-2 text-sm text-white shadow-lg">
      <span>Saiu uma versão nova do AURA.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-aura-petrol-700"
      >
        <RefreshCw size={13} /> Atualizar agora
      </button>
    </div>
  );
}
