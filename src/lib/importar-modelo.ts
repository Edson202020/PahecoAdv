// Importação de modelos: arquivo do computador (pasta local ou pasta sincronizada da nuvem)
// ou link público do Google Drive/Docs, OneDrive/SharePoint ou Dropbox.
import JSZip from "jszip";

export const LIMITE_ARQUIVO = 5 * 1024 * 1024; // 5 MB

// ---------- Word (.docx) para o texto com marcações do modelo ----------

const desescapar = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Converte o corpo de um .docx nas marcações dos modelos (# título, ## subtítulo, >> centralizado, **negrito**, __sublinhado__). */
export async function docxParaTexto(bytes: Uint8Array | Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) throw new Error("O arquivo não parece ser um documento do Word (.docx).");
  const corpo = xml.slice(xml.indexOf("<w:body"));
  const linhas: string[] = [];
  for (const [, p] of corpo.matchAll(/<w:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:p>)/g)) {
    if (!p) { linhas.push(""); continue; }
    const pPr = /<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(p)?.[1] ?? "";
    const estilo = /<w:pStyle w:val="([^"]+)"/.exec(pPr)?.[1]?.toLowerCase() ?? "";
    const centro = /<w:jc w:val="center"\/>/.test(pPr);
    let texto = "";
    let tudoNegrito = true;
    let temTexto = false;
    for (const [, r] of p.matchAll(/<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g)) {
      const rPr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(r)?.[1] ?? "";
      const negrito = /<w:b(?:\s+w:val="(?:1|true)")?\s*\/>/.test(rPr);
      const sublinhado = /<w:u\s+w:val="(?!none)[^"]+"\s*\/>/.test(rPr);
      let t = "";
      for (const [, parte, tag] of r.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:(tab|br)\b[^>]*\/>/g)) {
        t += tag === "tab" ? " " : tag === "br" ? " " : desescapar(parte ?? "");
      }
      if (!t) continue;
      if (t.trim()) { temTexto = true; if (!negrito) tudoNegrito = false; }
      const nucleo = t.trim();
      if (!nucleo) { texto += t; continue; }
      const antes = t.slice(0, t.indexOf(nucleo));
      const depois = t.slice(t.indexOf(nucleo) + nucleo.length);
      let marcado = nucleo;
      if (sublinhado && !/^_+$/.test(nucleo)) marcado = `__${marcado}__`;
      if (negrito) marcado = `**${marcado}**`;
      texto += antes + marcado + depois;
    }
    texto = texto.replace(/\*\*\s*\*\*/g, " ").replace(/\s+/g, " ").trim();
    if (!temTexto) { linhas.push(""); continue; }
    if (/^(title|titulo|ttulo|heading1|ttulo1)$/.test(estilo)) linhas.push(`# ${texto.replace(/\*\*/g, "")}`);
    else if (/^(heading[2-9]|ttulo[2-9]|subtitle)$/.test(estilo)) linhas.push(`## ${texto.replace(/\*\*/g, "")}`);
    else if (centro && tudoNegrito && linhas.filter((l) => l.trim()).length === 0) linhas.push(`# ${texto.replace(/\*\*/g, "")}`);
    else if (centro) linhas.push(`>> ${texto}`);
    else linhas.push(texto);
  }
  return limparTexto(linhas.join("\n"));
}

/** Tira linhas em branco repetidas e espaços no fim. */
export const limparTexto = (t: string) =>
  t.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").replace(/\n{3,}/g, "\n\n").trim();

/** Identifica o tipo do arquivo pelo conteúdo e devolve o texto do modelo. */
export async function arquivoParaTexto(bytes: Uint8Array, nome = ""): Promise<string> {
  if (bytes.length > LIMITE_ARQUIVO) throw new Error("Arquivo acima de 5 MB.");
  const ini = Buffer.from(bytes.subarray(0, 5)).toString("latin1");
  if (ini.startsWith("PK")) return docxParaTexto(bytes);
  if (ini.startsWith("%PDF")) throw new Error("PDF não pode ser convertido em modelo. Abra no Word e salve como .docx, ou copie o texto.");
  if (ini.startsWith("\xd0\xcf\x11\xe0")) throw new Error("Formato .doc antigo. Abra no Word e salve como .docx.");
  const texto = new TextDecoder("utf-8").decode(bytes);
  if (/^\s*<(!doctype|html)/i.test(texto)) {
    throw new Error("O link abriu uma página, não o arquivo. Confira se o compartilhamento está como \"qualquer pessoa com o link\".");
  }
  if (/[\x00-\x08\x0e-\x1f]/.test(texto.slice(0, 2000))) throw new Error(`Formato não reconhecido${nome ? ` (${nome})` : ""}. Use .docx ou .txt.`);
  return limparTexto(texto);
}

// ---------- Links da nuvem ----------

const HOSTS = [
  "docs.google.com", "drive.google.com", "drive.usercontent.google.com", "googleusercontent.com",
  "dropbox.com", "dropboxusercontent.com",
  "onedrive.live.com", "1drv.ms", "1drv.com", "onedrive.com", "sharepoint.com",
];

export function hostPermitido(host: string): boolean {
  const h = host.toLowerCase();
  return HOSTS.some((x) => h === x || h.endsWith(`.${x}`));
}

/** Converte o link de compartilhamento no link de download do arquivo. */
export function linkDeDownload(link: string): { url: string; servico: string } | { erro: string } {
  let u: URL;
  try { u = new URL(link.trim()); } catch { return { erro: "Link inválido." }; }
  if (u.protocol !== "https:") return { erro: "Use um link https." };
  if (!hostPermitido(u.hostname)) return { erro: "Link não aceito. Use Google Drive ou Google Docs, OneDrive, SharePoint ou Dropbox." };
  const h = u.hostname.toLowerCase();
  if (h === "docs.google.com") {
    const id = /\/document\/d\/([\w-]+)/.exec(u.pathname)?.[1];
    if (!id) return { erro: "Link do Google Docs sem identificação do documento." };
    return { url: `https://docs.google.com/document/d/${id}/export?format=docx`, servico: "Google Docs" };
  }
  if (h === "drive.google.com") {
    const id = /\/file\/d\/([\w-]+)/.exec(u.pathname)?.[1] ?? u.searchParams.get("id");
    if (!id || !/^[\w-]+$/.test(id)) return { erro: "Link do Google Drive sem identificação do arquivo." };
    return { url: `https://drive.google.com/uc?export=download&id=${id}`, servico: "Google Drive" };
  }
  if (h.endsWith("dropbox.com")) {
    u.searchParams.delete("dl");
    u.searchParams.set("dl", "1");
    return { url: u.toString(), servico: "Dropbox" };
  }
  if (h.endsWith("sharepoint.com") || h === "onedrive.live.com") {
    u.searchParams.set("download", "1");
    return { url: u.toString(), servico: "OneDrive/SharePoint" };
  }
  return { url: u.toString(), servico: "OneDrive" };
}

/**
 * Baixa o arquivo seguindo redirecionamentos só entre serviços de nuvem aceitos,
 * com tempo e tamanho máximos. Não acessa nenhum outro endereço.
 */
export async function baixarDaNuvem(
  url: string,
  buscar: typeof fetch = fetch,
): Promise<{ bytes: Uint8Array; nome: string }> {
  let atual = url;
  for (let saltos = 0; saltos < 6; saltos++) {
    const u = new URL(atual);
    if (u.protocol !== "https:" || !hostPermitido(u.hostname)) throw new Error("O link redirecionou para um endereço não aceito.");
    const r = await buscar(atual, { redirect: "manual", signal: AbortSignal.timeout(20000), headers: { "User-Agent": "Mozilla/5.0" } });
    if (r.status >= 300 && r.status < 400) {
      const destino = r.headers.get("location");
      if (!destino) throw new Error("Redirecionamento sem destino.");
      atual = new URL(destino, atual).toString();
      continue;
    }
    if (r.status === 401 || r.status === 403 || r.status === 404) {
      throw new Error("Arquivo não acessível. Deixe o compartilhamento como \"qualquer pessoa com o link\" ou baixe o arquivo e envie pela opção do computador.");
    }
    if (!r.ok) throw new Error(`O serviço respondeu com erro ${r.status}.`);
    const tamanho = Number(r.headers.get("content-length") ?? 0);
    if (tamanho > LIMITE_ARQUIVO) throw new Error("Arquivo acima de 5 MB.");
    const partes: Uint8Array[] = [];
    let total = 0;
    const leitor = r.body?.getReader();
    if (!leitor) throw new Error("Resposta vazia.");
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      total += value.length;
      if (total > LIMITE_ARQUIVO) { await leitor.cancel(); throw new Error("Arquivo acima de 5 MB."); }
      partes.push(value);
    }
    const bytes = new Uint8Array(total);
    let pos = 0;
    for (const p of partes) { bytes.set(p, pos); pos += p.length; }
    const disp = r.headers.get("content-disposition") ?? "";
    const nome = decodeURIComponent(/filename\*=UTF-8''([^;]+)/i.exec(disp)?.[1] ?? /filename="?([^";]+)"?/i.exec(disp)?.[1] ?? "");
    return { bytes, nome };
  }
  throw new Error("Redirecionamentos demais.");
}

/** Nome sugerido para o modelo a partir do nome do arquivo. */
export const nomeDoArquivo = (nome: string) => nome.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim().slice(0, 120);
