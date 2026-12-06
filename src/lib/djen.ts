import { db } from "./db";
import { normalizarCnj, somenteDigitos } from "./formatos";
import { campo, hash, lerDataApi, type Item } from "./aasp";

// DJEN (Diário de Justiça Eletrônico Nacional, CNJ): comunicações processuais por número de OAB.
// Desde 29/11/2024 os atos judiciais do STJ também são publicados no DJEN (Resolução STJ/GP 19/2024).
// O endereço abaixo é o da consulta pública do Comunica PJe. Ele e os nomes dos campos ainda devem
// ser conferidos com a documentação do CNJ; por isso o endereço pode ser trocado em DJEN_API_URL e a
// leitura aceita as variações mais prováveis de cada campo.
const BASE = process.env.DJEN_API_URL || "https://comunicaapi.pje.jus.br/api/v1/comunicacao";
const POR_PAGINA = 100;
const MAX_PAGINAS = 20;

export type Oab = { numero: string; uf: string };

/** Lê "SP 260.986", "260986/SP", "OAB/SP 260.986" ou "260.986-SP". */
export function lerOab(texto: string | null | undefined): Oab | null {
  if (!texto) return null;
  const uf = texto.toUpperCase().match(/\b([A-Z]{2})\b/)?.[1];
  const numero = somenteDigitos(texto.replace(/\b[A-Z]{2}\b/gi, ""));
  if (!uf || !numero || uf === "OA") return null;
  return { numero: String(Number(numero)), uf };
}

/** OABs consultadas: as dos sócios e advogados ativos e as de PUBLICACOES_OABS (separadas por vírgula). */
export async function oabsMonitoradas(): Promise<Oab[]> {
  const usuarios = await db.usuario.findMany({
    where: { ativo: true, perfil: { in: ["SOCIO", "ADVOGADO"] }, oab: { not: null } },
    select: { oab: true },
  });
  const extras = (process.env.PUBLICACOES_OABS ?? "").split(",");
  const todas = [...usuarios.map((u) => u.oab), ...extras].map(lerOab).filter((o): o is Oab => !!o);
  return [...new Map(todas.map((o) => [`${o.numero}/${o.uf}`, o])).values()];
}

const diaIso = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

export function urlComunicacoes(oab: Oab, inicio: Date, fim: Date, pagina: number) {
  const q = new URLSearchParams({
    numeroOab: oab.numero,
    ufOab: oab.uf,
    dataDisponibilizacaoInicio: diaIso(inicio),
    dataDisponibilizacaoFim: diaIso(fim),
    pagina: String(pagina),
    itensPorPagina: String(POR_PAGINA),
  });
  return `${BASE}?${q}`;
}

export function converterComunicacao(item: Item, diaConsulta: Date) {
  const texto =
    campo(item, "texto", "conteudo", "textoComunicacao", "teor") ??
    Object.entries(item).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join("\n");
  const numeroBruto = campo(item, "numeroprocessocommascara", "numero_processo", "numeroProcesso", "processo");
  const numero = (numeroBruto && normalizarCnj(numeroBruto)) || texto.match(/\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}/)?.[0];
  const tribunal = campo(item, "siglaTribunal", "sigla_tribunal", "tribunal");
  const tipo = campo(item, "tipoComunicacao", "tipo_comunicacao", "tipoDocumento");
  return {
    idExterno: campo(item, "id", "hash", "idComunicacao"),
    dataDisponibilizacao:
      lerDataApi(campo(item, "data_disponibilizacao", "dataDisponibilizacao", "datadisponibilizacao")) ?? diaConsulta,
    dataPublicacao: null,
    diario: ["DJEN", tribunal].filter(Boolean).join(" "),
    orgao: [tribunal, tipo].filter(Boolean).join(" · ") || null,
    vara: campo(item, "nomeOrgao", "nome_orgao", "orgao"),
    numeroProcesso: numero ? (normalizarCnj(numero) ?? numero) : null,
    texto,
  };
}

async function buscarPagina(oab: Oab, inicio: Date, fim: Date, pagina: number) {
  const resposta = await fetch(urlComunicacoes(oab, inicio, fim, pagina), {
    cache: "no-store",
    headers: { accept: "application/json" },
  });
  if (!resposta.ok) throw new Error(`DJEN respondeu ${resposta.status} para a OAB ${oab.numero}/${oab.uf}`);
  const corpo = await resposta.json();
  const itens: Item[] = Array.isArray(corpo) ? corpo : (corpo?.items ?? corpo?.itens ?? corpo?.data ?? []);
  const total = Number(corpo?.count ?? corpo?.total ?? itens.length);
  return { itens: Array.isArray(itens) ? itens : [], total };
}

/** Grava as comunicações do período para as OABs, sem duplicar. */
export async function importarDjen(oabs: Oab[], inicio: Date, fim: Date) {
  let recebidas = 0;
  let novas = 0;
  for (const oab of oabs) {
    for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
      const { itens, total } = await buscarPagina(oab, inicio, fim, pagina);
      recebidas += itens.length;
      for (const item of itens) {
        const pub = converterComunicacao(item, fim);
        const idExterno = pub.idExterno ?? `${pub.dataDisponibilizacao.toISOString().slice(0, 10)}:${hash(pub.texto)}`;
        const existe = await db.publicacao.findUnique({ where: { origem_idExterno: { origem: "DJEN", idExterno } } });
        if (existe) continue;
        await db.publicacao.create({ data: { ...pub, idExterno, origem: "DJEN" } });
        novas++;
      }
      if (itens.length < POR_PAGINA || pagina * POR_PAGINA >= total) break;
    }
  }
  return { recebidas, novas };
}
