/**
 * Arquivo do Google Drive (PDF ou vídeo) que a Academy mostra dentro da própria
 * tela, no mesmo lugar do player do YouTube.
 *
 * 02/12/2026: os PDFs e vídeos de boas práticas de instalação (embutida e
 * exposta) ficam no Drive. O endereço "/file/d/<id>/preview" abre o leitor do
 * Drive (PDF ou vídeo) e dá para pôr num iframe. O arquivo precisa estar
 * compartilhado com "qualquer pessoa com o link".
 *
 * Pasta do Drive (/folders/…) não tem leitor: continua só como link externo.
 */
export function extrairDriveArquivoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname !== "drive.google.com") return null;
    const m = /^\/file\/d\/([\w-]{10,})/.exec(u.pathname);
    if (m) return m[1];
    if (u.pathname === "/open" || u.pathname === "/uc") {
      const id = u.searchParams.get("id");
      return id && /^[\w-]{10,}$/.test(id) ? id : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function urlDePreviaDoDrive(id: string): string {
  return `https://drive.google.com/file/d/${id}/preview`;
}

/** PDF é página em pé: o leitor precisa de mais altura que um vídeo. */
export function ehPdfPeloTitulo(titulo: string | null | undefined): boolean {
  return /\bpdf\b/i.test(titulo ?? "");
}
