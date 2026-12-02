/**
 * Arquivos do Drive na Academy (src/lib/drive-embed.ts).
 */
import { ehPdfPeloTitulo, extrairDriveArquivoId, urlDePreviaDoDrive } from "./drive-embed";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}

console.log("drive na academy:");
const ID = "1e2Qhl6q_ygjA8sNH-5RpMX0LpavewcNj";
igual(extrairDriveArquivoId(`https://drive.google.com/file/d/${ID}/view?usp=sharing`), ID, "link de compartilhar");
igual(extrairDriveArquivoId(`https://drive.google.com/file/d/${ID}/preview`), ID, "link de prévia");
igual(extrairDriveArquivoId(`https://drive.google.com/open?id=${ID}`), ID, "link antigo open?id=");
igual(extrairDriveArquivoId("https://drive.google.com/drive/folders/1B6Lkm4UqGSvCTnr1gMnVk2TVTVjXmJn6?usp=sharing"), null, "pasta não tem leitor");
igual(extrairDriveArquivoId("https://www.youtube.com/watch?v=abc"), null, "YouTube não é Drive");
igual(extrairDriveArquivoId("https://evil.com/file/d/" + ID), null, "outro site não passa");
igual(extrairDriveArquivoId("não é link"), null, "texto solto");
igual(urlDePreviaDoDrive(ID), `https://drive.google.com/file/d/${ID}/preview`, "endereço do iframe");
igual(ehPdfPeloTitulo("Boas práticas — Lareira embutida (PDF)"), true, "PDF pelo título");
igual(ehPdfPeloTitulo("Guia de instalação em vídeo"), false, "vídeo não é PDF");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
