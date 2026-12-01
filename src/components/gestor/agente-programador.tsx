"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink, GitPullRequest, Loader2, Plug, RotateCcw, Send, Wrench, X } from "lucide-react";
import { Alerta, Card, CardHeader, classeBotao, Selo, type Tom } from "@/components/ui";
import { confirmar } from "@/lib/dialogo";

interface Pedido {
  id: string;
  origem: string;
  titulo: string;
  pedido: string;
  status: string;
  gravidade: string | null;
  motivos: string[] | null;
  arquivos: string[] | null;
  linhas: number | null;
  resumo: string | null;
  pr_numero: number | null;
  pr_url: string | null;
  rodada_url: string | null;
  erro: string | null;
  criado_em: string;
  publicado_em: string | null;
  pedidoPorNome: string | null;
  aprovadoPorNome: string | null;
}

interface Situacao {
  repositorio: string;
  conectado: boolean;
  temToken: boolean;
  roteiroNoMain: boolean;
  erroConexao: string | null;
  limites: { leve: { arquivos: number; linhas: number }; automaticasPorDia: number; pedidosPorDia: number };
  pedidos: Pedido[];
}

const ESTADO: Record<string, { rotulo: string; tom: Tom }> = {
  na_fila: { rotulo: "Na fila", tom: "neutro" },
  programando: { rotulo: "Programando", tom: "marca" },
  aguardando_aprovacao: { rotulo: "Esperando aprovação", tom: "atencao" },
  publicando: { rotulo: "Publicando", tom: "marca" },
  publicada: { rotulo: "No ar", tom: "sucesso" },
  recusada: { rotulo: "Recusada", tom: "neutro" },
  falhou: { rotulo: "Não deu certo", tom: "perigo" },
  desfeita: { rotulo: "Desfeita", tom: "neutro" },
};

const ORIGEM: Record<string, string> = { gestor: "Pedido de gestor", "cacador-erros": "Caçador de Erros", diretora: "Diretora" };

function quando(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/**
 * Gestor › Agente Programador (só gestor mestre): pedir uma mudança no
 * sistema por texto, acompanhar o que os caçadores mandaram corrigir e
 * aprovar, recusar ou desfazer. Correção leve sobe sozinha; grave espera aqui.
 */
export function AgenteProgramador() {
  const [s, setS] = useState<Situacao | null>(null);
  const [erroTela, setErroTela] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [ligando, setLigando] = useState(false);
  const [agindo, setAgindo] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const r = await fetch("/api/gestor/programador", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) setErroTela(d.erro ?? "Não foi possível carregar.");
      else {
        setS(d);
        setErroTela(null);
      }
    } catch {
      setErroTela("Não foi possível carregar.");
    }
  }, []);

  useEffect(() => {
    carregar();
    const t = setInterval(carregar, 30_000);
    return () => clearInterval(t);
  }, [carregar]);

  async function pedir() {
    setEnviando(true);
    setAviso(null);
    try {
      const r = await fetch("/api/gestor/programador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pedido: texto }),
      });
      const d = await r.json();
      if (!r.ok) setAviso(d.erro ?? "Não deu para enviar.");
      else {
        setTexto("");
        setAviso("Pedido enviado. O agente leva de 10 a 40 minutos para programar e testar; você recebe um aviso.");
        carregar();
      }
    } finally {
      setEnviando(false);
    }
  }

  async function ligar() {
    setLigando(true);
    setAviso(null);
    try {
      const r = await fetch("/api/gestor/programador/conexao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const d = await r.json();
      setToken("");
      setAviso(r.ok ? "Ligado ao GitHub." : d.erro ?? "Não deu para ligar.");
      carregar();
    } finally {
      setLigando(false);
    }
  }

  async function decidir(id: string, acao: "aprovar" | "recusar" | "desfazer") {
    if (acao === "desfazer" && !await confirmar("Desfazer esta correção? O sistema volta ao código de antes em cerca de 25 minutos.")) return;
    setAgindo(id + acao);
    setAviso(null);
    try {
      const r = await fetch(`/api/gestor/programador/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao }),
      });
      const d = await r.json();
      setAviso(
        r.ok
          ? acao === "aprovar"
            ? "Aprovada: entra no ar em cerca de 25 minutos."
            : acao === "recusar"
              ? "Recusada: nada foi publicado."
              : "Desfeita: o código de antes volta em cerca de 25 minutos."
          : d.erro ?? "Não deu certo.",
      );
      carregar();
    } finally {
      setAgindo(null);
    }
  }

  const esperando = s?.pedidos.filter((p) => p.status === "aguardando_aprovacao") ?? [];

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader
          icone={Wrench}
          titulo="Agente Programador"
          descricao={`Escreva o que precisa mudar ou corrigir no sistema. O Claude programa no GitHub, roda os testes e o build; correção leve (até ${s?.limites.leve.arquivos ?? 6} arquivos e ${s?.limites.leve.linhas ?? 150} linhas, longe de WhatsApp, login, vendas e metas) entra sozinha — até ${s?.limites.automaticasPorDia ?? 5} por dia. O resto espera a aprovação de um gestor mestre aqui.`}
        />
        {erroTela && <Alerta tom="perigo" titulo={erroTela} />}
        {s && !s.conectado && (
          <div className="mb-4 flex flex-col gap-2 rounded-lg border border-aura-mist p-3">
            <p className="flex items-center gap-2 text-sm font-medium text-aura-graphite">
              <Plug size={14} /> Ligar ao GitHub ({s.repositorio})
            </p>
            <p className="text-xs text-aura-graphite-soft">
              {s.temToken
                ? `O token gravado não funciona mais: ${s.erroConexao ?? "o GitHub recusou"}. Cole um novo.`
                : "Cole o token fine-grained do GitHub (só deste repositório, com Contents, Pull requests e Actions em leitura e escrita). Ele fica guardado no servidor e não aparece mais na tela."}
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                autoComplete="off"
                value={token}
                onChange={(e) => setToken(e.target.value.trim())}
                placeholder="github_pat_…"
                className="aura-input !h-9 flex-1"
              />
              <button type="button" onClick={ligar} disabled={ligando || token.length < 20} className={classeBotao("primario")}>
                {ligando ? <Loader2 size={14} className="animate-spin" /> : <Plug size={14} />} Ligar
              </button>
            </div>
          </div>
        )}
        {s?.conectado && !s.roteiroNoMain && (
          <Alerta tom="atencao" titulo="O roteiro agente-programador.yml ainda não está no main do GitHub." className="mb-3" />
        )}
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={4}
          placeholder="Ex.: Na tela de Vendas, o filtro de período não está contando as vendas do último dia. Corrija para incluir o dia final."
          className="aura-input py-2 text-sm"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-xs text-aura-graphite-soft">Seja específico: tela, o que acontece e o que deveria acontecer.</p>
          <button type="button" onClick={pedir} disabled={enviando || texto.trim().length < 15} className={classeBotao("primario")}>
            {enviando ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Pedir
          </button>
        </div>
        {aviso && <Alerta tom="info" titulo={aviso} className="mt-3" />}
      </Card>

      {esperando.length > 0 && (
        <Card>
          <CardHeader icone={GitPullRequest} titulo={`Esperando sua aprovação (${esperando.length})`} descricao="Correções graves: confira o resumo e os arquivos antes de aprovar." />
          <div className="flex flex-col gap-3">
            {esperando.map((p) => (
              <ItemPedido key={p.id} p={p} agindo={agindo} decidir={decidir} />
            ))}
          </div>
        </Card>
      )}

      <Card>
        <CardHeader icone={Wrench} titulo="Histórico" descricao="Os últimos 50 pedidos, dos gestores e dos caçadores de erro." />
        {!s ? (
          <p className="flex items-center gap-2 text-sm text-aura-graphite-soft">
            <Loader2 size={14} className="animate-spin" /> Carregando…
          </p>
        ) : s.pedidos.filter((p) => p.status !== "aguardando_aprovacao").length === 0 ? (
          <p className="text-sm text-aura-graphite-soft">Nenhum pedido ainda.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {s.pedidos
              .filter((p) => p.status !== "aguardando_aprovacao")
              .map((p) => (
                <ItemPedido key={p.id} p={p} agindo={agindo} decidir={decidir} />
              ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function ItemPedido({
  p,
  agindo,
  decidir,
}: {
  p: Pedido;
  agindo: string | null;
  decidir: (id: string, acao: "aprovar" | "recusar" | "desfazer") => void;
}) {
  const e = ESTADO[p.status] ?? { rotulo: p.status, tom: "neutro" as Tom };
  return (
    <div className="rounded-lg border border-aura-mist p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Selo tom={e.tom}>{e.rotulo}</Selo>
        {p.gravidade && <Selo tom={p.gravidade === "leve" ? "sucesso" : p.gravidade === "grave" ? "atencao" : "perigo"}>{p.gravidade}</Selo>}
        <span className="text-sm font-medium text-aura-graphite">{p.titulo}</span>
      </div>
      <p className="mt-1 text-xs text-aura-graphite-soft">
        {ORIGEM[p.origem] ?? p.origem}
        {p.pedidoPorNome ? ` · ${p.pedidoPorNome}` : ""} · {quando(p.criado_em)}
        {p.aprovadoPorNome ? ` · decidido por ${p.aprovadoPorNome}` : ""}
        {p.linhas != null ? ` · ${p.arquivos?.length ?? 0} arquivo(s), ${p.linhas} linha(s)` : ""}
      </p>
      {p.resumo && <p className="mt-2 whitespace-pre-line text-sm text-aura-graphite">{p.resumo}</p>}
      {p.motivos && p.motivos.length > 0 && p.status === "aguardando_aprovacao" && (
        <ul className="mt-2 list-disc pl-5 text-xs text-aura-graphite-soft">
          {p.motivos.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      {p.arquivos && p.arquivos.length > 0 && p.status === "aguardando_aprovacao" && (
        <p className="mt-1 break-all font-mono text-[11px] text-aura-graphite-soft">{p.arquivos.slice(0, 12).join(" · ")}</p>
      )}
      {p.erro && <p className="mt-2 text-xs text-aura-danger">{p.erro}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {p.status === "aguardando_aprovacao" && (
          <>
            <button type="button" onClick={() => decidir(p.id, "aprovar")} disabled={!!agindo} className={classeBotao("primario", "sm")}>
              {agindo === p.id + "aprovar" ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Aprovar e publicar
            </button>
            <button type="button" onClick={() => decidir(p.id, "recusar")} disabled={!!agindo} className={classeBotao("perigo-suave", "sm")}>
              <X size={13} /> Recusar
            </button>
          </>
        )}
        {p.status === "publicada" && (
          <button type="button" onClick={() => decidir(p.id, "desfazer")} disabled={!!agindo} className={classeBotao("secundario", "sm")}>
            {agindo === p.id + "desfazer" ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />} Desfazer
          </button>
        )}
        {p.pr_url && (
          <a href={p.pr_url} target="_blank" rel="noreferrer" className={classeBotao("fantasma", "sm")}>
            <ExternalLink size={13} /> Ver a mudança
          </a>
        )}
        {!p.pr_url && p.rodada_url && (
          <a href={p.rodada_url} target="_blank" rel="noreferrer" className={classeBotao("fantasma", "sm")}>
            <ExternalLink size={13} /> Ver a rodada
          </a>
        )}
      </div>
    </div>
  );
}
