"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CloudUpload, Loader2, XCircle } from "lucide-react";
import { Alerta, Card, CardHeader, classeBotao } from "@/components/ui";

/** O ID público da chave do Google criada para o backup (01/12/2026). */
const CLIENTE_PADRAO = "18932155689-qbbs6g2dbkuqqv8u97hulu2n46skor89.apps.googleusercontent.com";

interface Situacao {
  rcloneInstalado?: boolean;
  conectado?: boolean;
  chavePropria?: boolean;
  temPastaDoBackup?: boolean;
  pastas?: string[];
  erro?: string | null;
}

/**
 * Gestor › Saúde do sistema: o Google Drive do backup. Mostra se o rclone da
 * VPS está falando com o Drive e com chave própria, e deixa trocar a chave
 * (segredo + autorização do `rclone authorize`) sem precisar entrar na VPS.
 */
export function BackupDriveCard() {
  const [s, setS] = useState<Situacao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [clienteId, setClienteId] = useState(CLIENTE_PADRAO);
  const [segredo, setSegredo] = useState("");
  const [autorizacao, setAutorizacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const r = await fetch("/api/gestor/backup-drive", { cache: "no-store" });
      const d = await r.json();
      setS(r.ok ? d : { erro: d.erro });
    } catch {
      setS({ erro: "Não consegui consultar a VPS." });
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function conectar() {
    setEnviando(true);
    setErro(null);
    setOk(false);
    try {
      const r = await fetch("/api/gestor/backup-drive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: clienteId, clientSecret: segredo, token: autorizacao }),
      });
      const d = await r.json();
      if (!r.ok) {
        setErro(d.erro ?? "Não deu certo.");
      } else {
        setS(d);
        setOk(Boolean(d.conectado));
        if (!d.conectado) setErro(d.erro ? `Chave gravada, mas o Drive não respondeu: ${d.erro}` : "Chave gravada, mas o Drive não respondeu.");
        setSegredo("");
        setAutorizacao("");
      }
    } catch {
      setErro("Não consegui falar com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  const pronto = s?.conectado && s?.chavePropria;

  return (
    <Card>
      <CardHeader
        icone={CloudUpload}
        titulo="Google Drive do backup"
        descricao="O backup das 22h copia o banco, as sessões do WhatsApp e o sistema para a pasta AURA Backups do seu Drive."
      />
      {carregando ? (
        <p className="flex items-center gap-2 text-sm text-aura-graphite-soft">
          <Loader2 size={14} className="animate-spin" /> Consultando a VPS…
        </p>
      ) : (
        <div className="flex flex-col gap-1 text-sm">
          <p className="flex items-center gap-2">
            {s?.conectado ? <CheckCircle2 size={15} className="text-aura-success" /> : <XCircle size={15} className="text-aura-danger" />}
            {s?.conectado ? "O Drive está respondendo" : "O Drive não está respondendo"}
            {s?.conectado && (s?.temPastaDoBackup ? " — pasta AURA Backups encontrada." : " — a pasta AURA Backups ainda não existe (aparece no próximo backup).")}
          </p>
          <p className="flex items-center gap-2">
            {s?.chavePropria ? <CheckCircle2 size={15} className="text-aura-success" /> : <XCircle size={15} className="text-aura-warning" />}
            {s?.chavePropria
              ? "Usando a chave própria do Google (sem o limite da chave compartilhada)."
              : "Usando a chave compartilhada do rclone (limitada pelo Google)."}
          </p>
          {s?.erro && !s?.conectado && <p className="text-xs text-aura-graphite-soft">{s.erro}</p>}
        </div>
      )}

      {!pronto && (
        <div className="mt-4 flex flex-col gap-3 border-t border-aura-mist pt-4">
          <p className="text-sm font-medium text-aura-graphite">Conectar com a chave própria</p>
          <label className="text-xs font-medium text-aura-graphite-soft">
            ID do cliente (Google Cloud)
            <input value={clienteId} onChange={(e) => setClienteId(e.target.value.trim())} className="aura-input mt-1 !h-9" />
          </label>
          <label className="text-xs font-medium text-aura-graphite-soft">
            Segredo (começa com GOCSPX-)
            <input
              type="password"
              autoComplete="off"
              value={segredo}
              onChange={(e) => setSegredo(e.target.value)}
              className="aura-input mt-1 !h-9"
            />
          </label>
          <label className="text-xs font-medium text-aura-graphite-soft">
            Autorização (a linha de {"{"} até {"}"} que o rclone authorize gerou)
            <textarea
              value={autorizacao}
              onChange={(e) => setAutorizacao(e.target.value)}
              rows={3}
              spellCheck={false}
              className="aura-input mt-1 py-2 font-mono text-xs"
            />
          </label>
          <div>
            <button
              type="button"
              onClick={conectar}
              disabled={enviando || !segredo.trim() || !autorizacao.trim()}
              className={classeBotao("primario")}
            >
              {enviando ? <Loader2 size={14} className="animate-spin" /> : <CloudUpload size={14} />}
              {enviando ? "Conectando…" : "Conectar e testar"}
            </button>
          </div>
        </div>
      )}
      {erro && <Alerta tom="perigo" titulo={erro} className="mt-3" />}
      {ok && <Alerta tom="sucesso" titulo="Pronto: o backup das 22h já sobe com a chave própria." className="mt-3" />}
    </Card>
  );
}
