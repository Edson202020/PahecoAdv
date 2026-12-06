import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { deflateSync } from "node:zlib";
import {
  contraste, cssTema, decodificarImagem, dimensoesImagem, identidadeEfetiva, lerCor, lerIdentidade, lerImagem,
  tamanhoNoDocumento, variaveisTema, LARGURA_UTIL_EMU,
} from "./identidade";
import { gerarDocx } from "./documentos";

/** PNG mínimo válido (RGB, uma linha de pixels pretos). */
function png(largura: number, altura: number): Buffer {
  const crc = (b: Buffer) => {
    let c = ~0;
    for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
    return ~c >>> 0;
  };
  const bloco = (tipo: string, dados: Buffer) => {
    const t = Buffer.concat([Buffer.from(tipo), dados]);
    const len = Buffer.alloc(4); len.writeUInt32BE(dados.length);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(t));
    return Buffer.concat([len, t, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4); ihdr[8] = 8; ihdr[9] = 2;
  const linhas = Buffer.alloc((largura * 3 + 1) * altura);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), bloco("IHDR", ihdr), bloco("IDAT", deflateSync(linhas)), bloco("IEND", Buffer.alloc(0))]);
}
const dataUrl = (b: Buffer, tipo = "png") => `data:image/${tipo};base64,${b.toString("base64")}`;
/** Cabeçalho JPEG mínimo com SOF0 (só para leitura das dimensões). */
const jpeg = (l: number, a: number) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, a >> 8, a & 255, l >> 8, l & 255, 3, 0, 0, 0]);

describe("identidade visual", () => {
  it("o que o advogado definiu prevalece sobre o escritório", () => {
    const r = identidadeEfetiva({ corPrimaria: "#112233", corSecundaria: "#000000", timbradoCabecalho: "E" }, { corPrimaria: "#445566", timbradoCabecalho: null });
    expect(r).toEqual({ corPrimaria: "#445566", corSecundaria: "#000000", timbradoCabecalho: "E", timbradoRodape: null });
    expect(identidadeEfetiva(null, null).corPrimaria).toBeNull();
  });

  it("gera as variáveis do tema a partir das cores", () => {
    const v = variaveisTema({ corPrimaria: "#1E40AF", corSecundaria: null });
    expect(v["--color-marca-600"]).toBe("#1e40af");
    expect(Object.keys(v)).toHaveLength(5);
    expect(variaveisTema({ corPrimaria: "#1e40af", corSecundaria: "#0b1220" })["--color-marca-900"]).toBe("#0b1220");
    expect(cssTema({ corPrimaria: null, corSecundaria: null })).toBe("");
    expect(cssTema({ corPrimaria: "#1e40af", corSecundaria: null })).toMatch(/^:root\{--color-marca-50:#[0-9a-f]{6};/);
    expect(variaveisTema({ corPrimaria: "red;}body{x", corSecundaria: null })).toEqual({});
  });

  it("recusa cores claras demais para texto branco", () => {
    expect(contraste("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect("erro" in lerCor("#ffff00", "Cor")).toBe(true);
    expect(lerCor("#1E40AF", "Cor")).toEqual({ valor: "#1e40af" });
    expect(lerCor("", "Cor")).toEqual({ valor: null });
    expect("erro" in lerCor("azul", "Cor")).toBe(true);
  });

  it("lê dimensões de PNG e JPEG", () => {
    expect(dimensoesImagem(png(40, 10), "png")).toEqual({ largura: 40, altura: 10 });
    expect(dimensoesImagem(jpeg(800, 200), "jpeg")).toEqual({ largura: 800, altura: 200 });
    expect(decodificarImagem("data:image/gif;base64,AAAA")).toBeNull();
  });

  it("valida a imagem do timbrado", () => {
    expect(lerImagem(dataUrl(png(20, 5)), "Cabeçalho")).toEqual({ valor: dataUrl(png(20, 5)) });
    expect(lerImagem("", "Cabeçalho")).toEqual({ valor: null });
    expect(lerImagem("data:image/svg+xml;base64,PHN2Zy8+", "Cabeçalho")).toEqual({ erro: "Cabeçalho: envie uma imagem PNG ou JPEG." });
    expect(lerImagem("data:image/png;base64,AAAA", "Cabeçalho")).toHaveProperty("erro");
    const grande = Buffer.concat([png(10, 10), Buffer.alloc(1024 * 1024)]);
    expect(lerImagem(dataUrl(grande), "Cabeçalho")).toHaveProperty("erro");
  });

  it("lê todos os campos do formulário de uma vez", () => {
    const f = new FormData();
    f.set("corPrimaria", "#1e40af");
    f.set("timbradoCabecalho", dataUrl(png(20, 5)));
    const r = lerIdentidade(f);
    expect("identidade" in r && r.identidade.corPrimaria).toBe("#1e40af");
    f.set("corSecundaria", "#eeeeee");
    expect(lerIdentidade(f)).toHaveProperty("erro");
  });

  it("ajusta o tamanho da imagem à página sem distorcer", () => {
    const largo = tamanhoNoDocumento({ largura: 3000, altura: 300 }, "cabecalho");
    expect(largo.cx).toBe(LARGURA_UTIL_EMU);
    expect(largo.cy).toBe(Math.round(LARGURA_UTIL_EMU / 10));
    const alto = tamanhoNoDocumento({ largura: 1000, altura: 1000 }, "rodape");
    expect(alto).toEqual({ cx: 914400, cy: 914400 });
  });

  it("coloca o timbrado no cabeçalho e no rodapé do .docx", async () => {
    const buf = await gerarDocx("Texto", {}, { cabecalho: dataUrl(png(600, 100)), rodape: dataUrl(jpeg(800, 100), "jpeg") });
    const zip = await JSZip.loadAsync(buf);
    expect(zip.file("word/media/timbrado-cabecalho.png")).not.toBeNull();
    expect(zip.file("word/media/timbrado-rodape.jpeg")).not.toBeNull();
    for (const arq of ["header1.xml", "header2.xml", "footer1.xml", "footer2.xml"]) {
      const xml = await zip.file(`word/${arq}`)!.async("string");
      expect(xml).toContain('r:embed="rIdTimbrado"');
      expect(xml.trim().endsWith(arq.startsWith("header") ? "</w:hdr>" : "</w:ftr>")).toBe(true);
      const rels = await zip.file(`word/_rels/${arq}.rels`)!.async("string");
      expect(rels).toContain('Id="rIdTimbrado"');
    }
    const tipos = await zip.file("[Content_Types].xml")!.async("string");
    expect(tipos).toContain('Extension="jpeg"');
    const semTimbrado = await JSZip.loadAsync(await gerarDocx("Texto", {}));
    expect(await semTimbrado.file("word/header1.xml")!.async("string")).toContain('r:embed="rId1"');
  });
});
