"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, Check, Copy, Loader2, RefreshCw, Smartphone } from "lucide-react";
import { classeBotao } from "@/components/ui";
import { confirmar } from "@/lib/dialogo";

/**
 * Liga a agenda do CRM ao calendário do celular.
 *
 * Em vez de pedir login do Google, o CRM publica um endereço secreto no
 * formato que todos os calendários entendem (.ics). O Google Agenda e o
 * calendário do iPhone buscam esse endereço sozinhos, de tempos em tempos:
 * o compromisso marcado aqui aparece no celular e lembra na hora.
 */
export function ConectarCalendario() {
  const [caminho, setCaminho] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [copiado, setCopiado] = useState(false);
  const [trocando, setTrocando] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const res = await fetch("/api/minha-agenda", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.erro ?? "Não consegui buscar seu endereço.");
      setCaminho(json.caminho);
      setErro(null);
    } catch (e: any) {
      setErro(e?.message ?? "Não consegui buscar seu endereço.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const enderecoHttps = caminho && typeof window !== "undefined" ? `${window.location.origin}${caminho}` : "";
  const enderecoWebcal = enderecoHttps.replace(/^https?:/, "webcal:");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enderecoHttps);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setErro("Não consegui copiar. Selecione o endereço e copie manualmente.");
    }
  }

  async function gerarNovo() {
    if (!await confirmar("Gerar um endereço novo? O calendário que você já conectou no celular vai parar de atualizar e precisará ser conectado de novo.")) {
      return;
    }
    setTrocando(true);
    try {
      const res = await fetch("/api/minha-agenda", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.erro ?? "Não consegui gerar.");
      setCaminho(json.caminho);
    } catch (e: any) {
      setErro(e?.message ?? "Não consegui gerar.");
    } finally {
      setTrocando(false);
    }
  }

  return (
    <section className="aura-card">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="flex w-full items-center gap-3 rounded-xl px-5 py-4 text-left transition hover:bg-aura-sunken/40"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-aura-sunken">
          <CalendarClock size={17} className="text-aura-petrol-600" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-aura-graphite">
            Ver esta agenda no meu celular
          </span>
          <span className="block text-xs text-aura-graphite-soft">
            Conecte uma vez e todo compromisso marcado aqui aparece no seu calendário, com lembrete.
          </span>
        </span>
        <span className={classeBotao("secundario", "sm", "pointer-events-none shrink-0")}>
          {aberto ? "Fechar" : "Conectar"}
        </span>
      </button>

      {aberto && (
        <div className="space-y-4 border-t border-aura-mist px-5 py-4">
          {carregando ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-aura-petrol-500" />
            </div>
          ) : (
            <>
              <div>
                <p className="aura-label text-xs">
                  Seu endereço de calendário (é pessoal — não compartilhe)
                </p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={enderecoHttps}
                    onFocus={(e) => e.currentTarget.select()}
                    className="aura-input min-w-0 flex-1 bg-aura-sunken font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void copiar()}
                    className={classeBotao("secundario", "md", "shrink-0")}
                  >
                    {copiado ? <Check size={14} className="text-aura-success" /> : <Copy size={14} />}
                    {copiado ? "Copiado" : "Copiar"}
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-aura-mist bg-aura-sunken/50 p-3">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-aura-graphite">
                    <Smartphone size={13} className="text-aura-graphite-soft" /> iPhone e iPad
                  </p>
                  <p className="text-xs leading-relaxed text-aura-graphite-soft">
                    Abra este link no Safari do celular e confirme em <strong>Assinar</strong>:
                  </p>
                  <a
                    href={enderecoWebcal}
                    className="mt-2 inline-block break-all text-xs font-medium text-aura-petrol-600 underline-offset-2 hover:underline"
                  >
                    Assinar no calendário do iPhone
                  </a>
                </div>

                <div className="rounded-lg border border-aura-mist bg-aura-sunken/50 p-3">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-aura-graphite">
                    <CalendarClock size={13} className="text-aura-graphite-soft" /> Google Agenda
                  </p>
                  <p className="text-xs leading-relaxed text-aura-graphite-soft">
                    No computador, abra o Google Agenda, clique no <strong>+</strong> ao lado de
                    &quot;Outras agendas&quot;, escolha <strong>De URL</strong> e cole o endereço acima.
                    Depois ele aparece também no app do celular.
                  </p>
                  <a
                    href="https://calendar.google.com/calendar/u/0/r/settings/addbyurl"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-xs font-medium text-aura-petrol-600 underline-offset-2 hover:underline"
                  >
                    Abrir a tela do Google Agenda
                  </a>
                </div>
              </div>

              <p className="text-xs text-aura-graphite-soft">
                O calendário atualiza sozinho (o Google costuma levar algumas horas; o iPhone pode ser
                ajustado para 15 minutos nos ajustes da assinatura). Entram os compromissos da agenda e
                os próximos contatos marcados nas atividades.
              </p>

              {erro && <p className="text-xs text-aura-danger">{erro}</p>}

              <button
                type="button"
                onClick={() => void gerarNovo()}
                disabled={trocando}
                className={classeBotao("fantasma", "sm")}
              >
                {trocando ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                Gerar um endereço novo
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
