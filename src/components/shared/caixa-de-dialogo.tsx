"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import {
  avisar,
  ouvirDialogos,
  type PedidoAviso,
  type PedidoConfirmar,
  type PedidoDialogo,
  type PedidoPerguntar,
  type TomAviso,
} from "@/lib/dialogo";

/**
 * Desenha os avisos, confirmações e perguntas de src/lib/dialogo.ts no visual
 * da AURA (cores do tema, claro/escuro e paletas). Montada uma vez no layout
 * raiz. Também troca o window.alert, para nenhum aviso sair na janela cinza
 * do navegador.
 */
const ESTILO: Record<TomAviso, { icone: typeof Info; cor: string; borda: string }> = {
  sucesso: { icone: CheckCircle2, cor: "text-aura-success", borda: "border-l-aura-success" },
  erro: { icone: XCircle, cor: "text-aura-danger", borda: "border-l-aura-danger" },
  atencao: { icone: AlertTriangle, cor: "text-aura-warning", borda: "border-l-aura-warning" },
  info: { icone: Info, cor: "text-aura-petrol-600", borda: "border-l-aura-petrol-500" },
};

export function CaixaDeDialogo() {
  const [avisos, setAvisos] = useState<PedidoAviso[]>([]);
  const [fila, setFila] = useState<Array<PedidoConfirmar | PedidoPerguntar>>([]);

  useEffect(() => {
    const parar = ouvirDialogos((p: PedidoDialogo) => {
      if (p.tipo === "aviso") {
        setAvisos((a) => [...a.slice(-3), p]);
        // Erro fica mais tempo na tela para dar tempo de ler.
        const tempo = p.tom === "erro" || p.tom === "atencao" ? 7000 : 4500;
        window.setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== p.id)), tempo);
      } else {
        setFila((f) => [...f, p]);
      }
    });
    const alertOriginal = window.alert;
    window.alert = (mensagem?: unknown) => avisar(String(mensagem ?? ""));
    return () => {
      parar();
      window.alert = alertOriginal;
    };
  }, []);

  const atual = fila[0];
  const fechar = () => setFila((f) => f.slice(1));

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end">
        {avisos.map((a) => {
          const e = ESTILO[a.tom];
          const Icone = e.icone;
          return (
            <div
              key={a.id}
              role={a.tom === "erro" ? "alert" : "status"}
              className={`aura-card pointer-events-auto flex w-full max-w-sm items-start gap-3 border-l-4 ${e.borda} p-3.5 shadow-xl animate-in fade-in slide-in-from-top-2`}
            >
              <Icone size={18} className={`mt-0.5 shrink-0 ${e.cor}`} />
              <p className="flex-1 whitespace-pre-line text-sm text-aura-graphite">{a.mensagem}</p>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setAvisos((x) => x.filter((y) => y.id !== a.id))}
                className="shrink-0 rounded p-0.5 text-aura-graphite-soft hover:bg-aura-sunken hover:text-aura-graphite"
              >
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
      {atual && <Janela key={atual.id} pedido={atual} aoFechar={fechar} />}
    </>
  );
}

function Janela({ pedido, aoFechar }: { pedido: PedidoConfirmar | PedidoPerguntar; aoFechar: () => void }) {
  const [texto, setTexto] = useState(pedido.tipo === "perguntar" ? pedido.padrao : "");
  const campo = useRef<HTMLTextAreaElement>(null);
  const botaoOk = useRef<HTMLButtonElement>(null);

  function responder(ok: boolean) {
    if (pedido.tipo === "confirmar") pedido.responder(ok);
    else pedido.responder(ok ? texto : null);
    aoFechar();
  }

  useEffect(() => {
    if (pedido.tipo === "perguntar") campo.current?.focus();
    else botaoOk.current?.focus();
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        responder(false);
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const perigo = pedido.tipo === "confirmar" && pedido.perigo;
  const Icone = perigo ? AlertTriangle : Info;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-aura-navy-950/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) responder(false);
      }}
    >
      <div role="dialog" aria-modal="true" className="aura-card w-full max-w-md p-5 shadow-2xl animate-in fade-in zoom-in-95">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
              perigo ? "bg-aura-danger/10 text-aura-danger" : "bg-aura-petrol-500/10 text-aura-petrol-600"
            }`}
          >
            <Icone size={18} />
          </span>
          <div className="min-w-0 flex-1">
            {pedido.titulo && <p className="mb-1 font-semibold text-aura-graphite">{pedido.titulo}</p>}
            <p className="whitespace-pre-line text-sm text-aura-graphite">{pedido.mensagem}</p>
            {pedido.tipo === "perguntar" && (
              <textarea
                ref={campo}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    responder(true);
                  }
                }}
                rows={3}
                className="aura-input mt-3 w-full py-2 text-sm"
              />
            )}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => responder(false)} className="aura-btn aura-btn-secundario">
            Cancelar
          </button>
          <button
            ref={botaoOk}
            type="button"
            onClick={() => responder(true)}
            className={`aura-btn ${perigo ? "aura-btn-perigo" : "aura-btn-primario"}`}
          >
            {pedido.botao}
          </button>
        </div>
      </div>
    </div>
  );
}
