/** Identidade visual do escritório e do advogado: timbrado (imagens) e cores. */

export const LIMITE_IMAGEM_BYTES = 1024 * 1024; // 1 MB por imagem
const PREFIXO = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/;

export type Identidade = {
  timbradoCabecalho: string | null;
  timbradoRodape: string | null;
  corPrimaria: string | null;
  corSecundaria: string | null;
};
export const CAMPOS_IDENTIDADE = ["timbradoCabecalho", "timbradoRodape", "corPrimaria", "corSecundaria"] as const;
export const IDENTIDADE_VAZIA: Identidade = { timbradoCabecalho: null, timbradoRodape: null, corPrimaria: null, corSecundaria: null };

/** O que o advogado definiu prevalece; o que ficou em branco vem do escritório. */
export function identidadeEfetiva(escritorio: Partial<Identidade> | null, usuario: Partial<Identidade> | null): Identidade {
  const r = { ...IDENTIDADE_VAZIA };
  for (const c of CAMPOS_IDENTIDADE) r[c] = usuario?.[c] || escritorio?.[c] || null;
  return r;
}

// ---------- Cores ----------

export const corValida = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const paraHex = (c: number[]) => `#${c.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, "0")).join("")}`;
/** Mistura a cor com branco (fator > 0) ou preto (fator < 0). */
export function misturar(hex: string, fator: number): string {
  const alvo = fator >= 0 ? 255 : 0;
  const f = Math.abs(fator);
  return paraHex(rgb(hex).map((x) => x + (alvo - x) * f));
}

function luminancia(hex: string) {
  const [r, g, b] = rgb(hex).map((x) => {
    const c = x / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Razão de contraste (WCAG) entre duas cores. */
export function contraste(a: string, b: string) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
/** Botões e o menu usam texto branco sobre a cor: exige contraste mínimo de 3:1 (texto grande e componentes). */
export const CONTRASTE_MINIMO = 3;

/** Variáveis de cor do tema (Tailwind: --color-marca-*). A primária pinta botões e destaques; a secundária, o menu. */
export function variaveisTema(cores: { corPrimaria: string | null; corSecundaria: string | null }): Record<string, string> {
  const v: Record<string, string> = {};
  if (cores.corPrimaria && corValida(cores.corPrimaria)) {
    const p = cores.corPrimaria.toLowerCase();
    v["--color-marca-50"] = misturar(p, 0.93);
    v["--color-marca-100"] = misturar(p, 0.8);
    v["--color-marca-600"] = p;
    v["--color-marca-700"] = misturar(p, -0.2);
    v["--color-marca-900"] = misturar(p, -0.65);
  }
  if (cores.corSecundaria && corValida(cores.corSecundaria)) v["--color-marca-900"] = cores.corSecundaria.toLowerCase();
  return v;
}

export function cssTema(cores: { corPrimaria: string | null; corSecundaria: string | null }): string {
  const v = variaveisTema(cores);
  const corpo = Object.entries(v).map(([k, x]) => `${k}:${x}`).join(";");
  return corpo ? `:root{${corpo}}` : "";
}

// ---------- Imagens do timbrado ----------

export type ImagemDecodificada = { tipo: "png" | "jpeg"; bytes: Buffer; largura: number; altura: number };

/** Largura e altura em pixels de um PNG ou JPEG. */
export function dimensoesImagem(bytes: Buffer, tipo: "png" | "jpeg"): { largura: number; altura: number } | null {
  if (tipo === "png") {
    if (bytes.length < 24 || bytes.readUInt32BE(0) !== 0x89504e47) return null;
    return { largura: bytes.readUInt32BE(16), altura: bytes.readUInt32BE(20) };
  }
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) { i++; continue; }
    const marcador = bytes[i + 1];
    const tamanho = bytes.readUInt16BE(i + 2);
    // SOF0..SOF15, exceto DHT (C4), JPG (C8) e DAC (CC)
    if (marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador)) {
      return { altura: bytes.readUInt16BE(i + 5), largura: bytes.readUInt16BE(i + 7) };
    }
    i += 2 + tamanho;
  }
  return null;
}

export function decodificarImagem(dataUrl: string): ImagemDecodificada | null {
  const m = PREFIXO.exec(dataUrl);
  if (!m) return null;
  const tipo = m[1] as "png" | "jpeg";
  const bytes = Buffer.from(m[2], "base64");
  const d = dimensoesImagem(bytes, tipo);
  return d && d.largura > 0 && d.altura > 0 ? { tipo, bytes, ...d } : null;
}

/**
 * Lê a imagem enviada pelo formulário. Campo vazio = sem timbrado.
 * Devolve o data URL validado, null (removido) ou uma mensagem de erro.
 */
export function lerImagem(valor: FormDataEntryValue | null, rotulo: string): { valor: string | null } | { erro: string } {
  const texto = typeof valor === "string" ? valor.trim() : "";
  if (!texto) return { valor: null };
  if (!PREFIXO.test(texto)) return { erro: `${rotulo}: envie uma imagem PNG ou JPEG.` };
  const img = decodificarImagem(texto);
  if (!img) return { erro: `${rotulo}: a imagem está corrompida ou em formato não reconhecido.` };
  if (img.bytes.length > LIMITE_IMAGEM_BYTES) return { erro: `${rotulo}: a imagem passa de 1 MB. Reduza o tamanho e tente de novo.` };
  return { valor: texto };
}

export function lerCor(valor: FormDataEntryValue | null, rotulo: string): { valor: string | null } | { erro: string } {
  const texto = typeof valor === "string" ? valor.trim() : "";
  if (!texto) return { valor: null };
  if (!corValida(texto)) return { erro: `${rotulo}: cor inválida.` };
  if (contraste(texto, "#ffffff") < CONTRASTE_MINIMO) {
    return { erro: `${rotulo}: cor muito clara para texto branco (contraste ${contraste(texto, "#ffffff").toFixed(1)}:1; o mínimo é ${CONTRASTE_MINIMO}:1). Escolha um tom mais escuro.` };
  }
  return { valor: texto.toLowerCase() };
}

/** Lê os quatro campos da identidade visual do formulário. */
export function lerIdentidade(dados: FormData): { identidade: Identidade } | { erro: string } {
  const partes = {
    timbradoCabecalho: lerImagem(dados.get("timbradoCabecalho"), "Cabeçalho do timbrado"),
    timbradoRodape: lerImagem(dados.get("timbradoRodape"), "Rodapé do timbrado"),
    corPrimaria: lerCor(dados.get("corPrimaria"), "Cor principal"),
    corSecundaria: lerCor(dados.get("corSecundaria"), "Cor do menu"),
  };
  const identidade = { ...IDENTIDADE_VAZIA };
  for (const c of CAMPOS_IDENTIDADE) {
    const p = partes[c];
    if ("erro" in p) return { erro: p.erro };
    identidade[c] = p.valor;
  }
  return { identidade };
}

// ---------- Timbrado no Word (.docx) ----------

const EMU_POR_PIXEL = 9525; // 96 dpi
export const LARGURA_UTIL_EMU = 5940425; // A4 com as margens do modelo (9355 twips)
const ALTURA_MAXIMA_EMU = { cabecalho: 1371600, rodape: 914400 }; // 1,5" e 1"

/** Tamanho da imagem no documento: cabe na largura útil e respeita a altura máxima, sem distorcer. */
export function tamanhoNoDocumento(img: { largura: number; altura: number }, onde: "cabecalho" | "rodape") {
  let cx = Math.min(LARGURA_UTIL_EMU, img.largura * EMU_POR_PIXEL);
  let cy = Math.round((cx * img.altura) / img.largura);
  if (cy > ALTURA_MAXIMA_EMU[onde]) {
    cy = ALTURA_MAXIMA_EMU[onde];
    cx = Math.round((cy * img.largura) / img.altura);
  }
  return { cx: Math.round(cx), cy };
}
