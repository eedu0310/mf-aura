"use client";

import { useState } from "react";
import { CheckCircle2, Smartphone } from "lucide-react";
import { Alerta, Botao, classeBotao } from "@/components/ui";
import { avisar, confirmar } from "@/lib/dialogo";
import type { EventoDoIphone } from "@/lib/calendario/iphone-regras";

export interface EstadoDoIphone {
  conectado: boolean;
  eventos: EventoDoIphone[];
  erro?: string;
}

export async function chamarIphone(opcoes?: RequestInit): Promise<EstadoDoIphone> {
  const res = await fetch("/api/calendario-iphone", { cache: "no-store", ...opcoes });
  const j = (await res.json().catch(() => ({}))) as Partial<EstadoDoIphone>;
  return {
    conectado: j.conectado === true,
    eventos: j.eventos ?? [],
    erro: res.ok ? undefined : (j.erro ?? "Não consegui ler o calendário do iPhone agora."),
  };
}

/**
 * O caminho de volta: compromissos do calendário do iPhone dentro da Agenda,
 * só para consulta e só para a própria pessoa (04/12/2026, pedido do dono).
 */
export function CalendarioDoIphone({
  estado,
  aoMudar,
}: {
  estado: EstadoDoIphone | null;
  aoMudar: (novo: EstadoDoIphone) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [link, setLink] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const conectado = estado?.conectado === true;

  async function conectar() {
    setOcupado(true);
    setErro(null);
    try {
      const novo = await chamarIphone({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link }),
      });
      if (novo.erro) return setErro(novo.erro);
      aoMudar(novo);
      setLink("");
      setAberto(false);
      avisar("Calendário do iPhone conectado!", "sucesso");
    } catch {
      setErro("Sem conexão. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  async function desconectar() {
    if (!(await confirmar("Desconectar o calendário do iPhone? Os compromissos dele somem da Agenda do AURA e continuam no seu celular."))) return;
    setOcupado(true);
    try {
      const novo = await chamarIphone({ method: "DELETE" });
      if (novo.erro) return setErro(novo.erro);
      aoMudar(novo);
      avisar("Desconectado. Desligue também o “Calendário Público” no iPhone.", "info");
    } catch {
      setErro("Sem conexão. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="aura-card">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        className="flex w-full items-center gap-3 rounded-xl px-5 py-4 text-left transition hover:bg-aura-sunken/40"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-aura-sunken">
          {conectado && !estado?.erro ? (
            <CheckCircle2 size={17} className="text-aura-success" />
          ) : (
            <Smartphone size={17} className="text-aura-petrol-600" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-aura-graphite">Ver o calendário do meu iPhone aqui</span>
          <span className={`block text-xs ${estado?.erro ? "text-aura-danger" : "text-aura-graphite-soft"}`}>
            {estado?.erro ?? (conectado ? "Conectado. Só você vê esses compromissos." : "O que você marca no iPhone aparece nesta agenda. Só você vê.")}
          </span>
        </span>
        <span className={classeBotao("secundario", "sm", "pointer-events-none shrink-0")}>
          {aberto ? "Fechar" : conectado ? "Ajustar" : "Conectar"}
        </span>
      </button>

      {aberto && (
        <div className="space-y-4 border-t border-aura-mist px-5 py-4">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-aura-graphite">
            <li>No iPhone, abra o app <strong>Calendário</strong> e toque em <strong>Calendários</strong>, embaixo.</li>
            <li>Toque no <strong>ⓘ</strong> ao lado do calendário que você quer (ele precisa estar na parte <strong>iCloud</strong>).</li>
            <li>Ligue <strong>Calendário Público</strong> e toque em <strong>Compartilhar Link</strong> › <strong>Copiar</strong>.</li>
            <li>Cole o link aqui:</li>
          </ol>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void conectar();
            }}
          >
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              aria-label="Link do calendário do iPhone"
              placeholder="webcal://…icloud.com/published/…"
              autoComplete="off"
              className="aura-input min-w-0 flex-1 text-sm"
            />
            <Botao type="submit" variante="primario" disabled={ocupado || !link.trim()}>
              {ocupado ? "Conectando…" : "Conectar"}
            </Botao>
          </form>
          {erro && <p role="alert" className="text-xs text-aura-danger">{erro}</p>}
          <Alerta
            tom="atencao"
            titulo="Use um calendário só de trabalho"
            descricao="Com o Calendário Público ligado, quem tiver o link consegue ver os compromissos dele. Não passe o link para ninguém."
          />
          {conectado && (
            <Botao variante="fantasma" tamanho="sm" onClick={() => void desconectar()} disabled={ocupado}>
              Desconectar
            </Botao>
          )}
        </div>
      )}
    </section>
  );
}
