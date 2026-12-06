import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { camposDoTexto, camposLivres, exemploPreenchido, lerCamposLivres, linhasPrevia, rotuloCampo } from "./modelos";
import { MODELOS_PADRAO, dadosModelosPadrao } from "./modelos-padrao";
import { CAMPOS_DISPONIVEIS } from "./modelo-texto";
import { arquivoParaTexto, baixarDaNuvem, docxParaTexto, hostPermitido, linkDeDownload } from "./importar-modelo";
import { gerarDocx } from "./documentos";

describe("campos dos modelos", () => {
  it("separa campos do sistema e campos livres", () => {
    const t = "{{cliente.nome}} {{honorarios.valor}} {{cliente.nome}} {{ representante.cargo }}";
    expect(camposDoTexto(t)).toEqual(["cliente.nome", "honorarios.valor", "representante.cargo"]);
    expect(camposLivres(t)).toEqual(["honorarios.valor", "representante.cargo"]);
    expect(rotuloCampo("honorarios.forma_pagamento")).toBe("Honorários: forma pagamento");
    expect(rotuloCampo("cliente.nome")).toBe(CAMPOS_DISPONIVEIS["cliente.nome"]);
  });

  it("lê do formulário só os campos livres do modelo", () => {
    const f = new FormData();
    f.set("livre.honorarios.valor", " 5.000,00 ");
    f.set("livre.cliente.nome", "não pode trocar o cadastro");
    f.set("livre.outro", "x");
    expect(lerCamposLivres(f, "{{honorarios.valor}} {{cliente.nome}}")).toEqual({ "honorarios.valor": "5.000,00" });
  });

  it("todo modelo padrão tem exemplo completo e sem travessão", () => {
    expect(new Set(MODELOS_PADRAO.map((m) => m.nome)).size).toBe(MODELOS_PADRAO.length);
    for (const m of MODELOS_PADRAO) {
      expect(exemploPreenchido(m.conteudo), m.nome).not.toContain("[PREENCHER");
      expect(m.conteudo, m.nome).not.toMatch(/[–—]/);
      for (const r of m.referencias) expect(r.url).toMatch(/^https:\/\/www\.planalto\.gov\.br\//);
    }
    expect(dadosModelosPadrao()[0]).not.toHaveProperty("referencias");
    const nomes = MODELOS_PADRAO.map((m) => m.nome).join("|");
    for (const n of ["pessoa física", "pessoa jurídica", "hipossuficiência", "endereço", "honorários"]) expect(nomes).toContain(n);
  });

  it("monta as linhas da prévia", () => {
    expect(linhasPrevia("# T\n\n## S\n>> c\ntexto")).toEqual([
      { tipo: "titulo", texto: "T" }, { tipo: "subtitulo", texto: "S" }, { tipo: "centro", texto: "c" }, { tipo: "paragrafo", texto: "texto" },
    ]);
  });
});

describe("importação de documentos", () => {
  it("converte .docx com título, negrito, sublinhado e centralizado", async () => {
    const zip = new JSZip();
    zip.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="x"><w:body>
      <w:p><w:pPr><w:pStyle w:val="Ttulo1"/></w:pPr><w:r><w:t>PROCURAÇÃO</w:t></w:r></w:p>
      <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>OUTORGANTE:</w:t></w:r><w:r><w:t xml:space="preserve"> Fulano &amp; Cia, </w:t></w:r><w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>ad judicia</w:t></w:r></w:p>
      <w:p/>
      <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>São Paulo, data.</w:t></w:r></w:p>
      <w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>CLÁUSULA</w:t></w:r></w:p>
    </w:body></w:document>`);
    const t = await docxParaTexto(await zip.generateAsync({ type: "uint8array" }));
    expect(t).toBe("# PROCURAÇÃO\n**OUTORGANTE:** Fulano & Cia, __ad judicia__\n\n>> São Paulo, data.\n## CLÁUSULA");
  });

  it("lê o .docx gerado pelo próprio sistema (ida e volta)", async () => {
    const buf = await gerarDocx("# TÍTULO\nTexto com **negrito**.\n>> Assinatura", {});
    const t = await arquivoParaTexto(new Uint8Array(buf));
    expect(t).toContain("# TÍTULO");
    expect(t).toContain("Texto com **negrito**.");
    expect(t).toContain(">> Assinatura");
  });

  it("aceita texto e recusa PDF, .doc antigo e página HTML", async () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    expect(await arquivoParaTexto(enc("Linha 1\r\n\r\n\r\n\r\nLinha 2  "))).toBe("Linha 1\n\nLinha 2");
    await expect(arquivoParaTexto(enc("%PDF-1.7"))).rejects.toThrow(/PDF/);
    await expect(arquivoParaTexto(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1]))).rejects.toThrow(/\.doc antigo/);
    await expect(arquivoParaTexto(enc("<!DOCTYPE html><html>"))).rejects.toThrow(/qualquer pessoa com o link/);
  });

  it("converte links de compartilhamento em links de download", () => {
    expect(linkDeDownload("https://docs.google.com/document/d/AbC_1-2/edit?usp=sharing")).toEqual({ url: "https://docs.google.com/document/d/AbC_1-2/export?format=docx", servico: "Google Docs" });
    expect(linkDeDownload("https://drive.google.com/file/d/XyZ9/view")).toEqual({ url: "https://drive.google.com/uc?export=download&id=XyZ9", servico: "Google Drive" });
    expect(linkDeDownload("https://www.dropbox.com/s/abc/modelo.docx?dl=0")).toMatchObject({ url: "https://www.dropbox.com/s/abc/modelo.docx?dl=1" });
    expect(linkDeDownload("https://escritorio.sharepoint.com/:w:/g/abc")).toMatchObject({ servico: "OneDrive/SharePoint" });
    expect(linkDeDownload("http://docs.google.com/document/d/x")).toHaveProperty("erro");
    expect(linkDeDownload("https://exemplo.com/a.docx")).toHaveProperty("erro");
    expect(linkDeDownload("https://docs.google.com.malicioso.com/document/d/x")).toHaveProperty("erro");
    expect(hostPermitido("doc-0s-1.googleusercontent.com")).toBe(true);
    expect(hostPermitido("googleusercontent.com.evil.io")).toBe(false);
  });

  it("segue redirecionamentos só entre serviços aceitos e limita o tamanho", async () => {
    const respostas: Record<string, Response> = {
      "https://drive.google.com/uc?export=download&id=1": new Response(null, { status: 303, headers: { location: "https://drive.usercontent.google.com/download?id=1" } }),
      "https://drive.usercontent.google.com/download?id=1": new Response("Texto do modelo", { headers: { "content-disposition": 'attachment; filename="Procuracao.txt"' } }),
      "https://drive.google.com/uc?export=download&id=2": new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest" } }),
      "https://drive.google.com/uc?export=download&id=3": new Response(new Uint8Array(6 * 1024 * 1024)),
      "https://drive.google.com/uc?export=download&id=4": new Response("negado", { status: 403 }),
    };
    const falso = (async (url: string) => respostas[url] ?? new Response("?", { status: 500 })) as unknown as typeof fetch;
    const r = await baixarDaNuvem("https://drive.google.com/uc?export=download&id=1", falso);
    expect(new TextDecoder().decode(r.bytes)).toBe("Texto do modelo");
    expect(r.nome).toBe("Procuracao.txt");
    await expect(baixarDaNuvem("https://drive.google.com/uc?export=download&id=2", falso)).rejects.toThrow(/não aceito/);
    await expect(baixarDaNuvem("https://drive.google.com/uc?export=download&id=3", falso)).rejects.toThrow(/5 MB/);
    await expect(baixarDaNuvem("https://drive.google.com/uc?export=download&id=4", falso)).rejects.toThrow(/qualquer pessoa com o link/);
  });
});
