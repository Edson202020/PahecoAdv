import { db } from "./db";
import { importarIntimacoes } from "./aasp";
import { importarDjen, oabsMonitoradas } from "./djen";
import { vincularPorNumero } from "./publicacoes";

/** Horários das consultas automáticas, em Brasília (dias úteis). */
export const HORARIOS_CONSULTA = ["06:00", "11:00", "15:00"] as const;

/** Fontes de publicações e situação da integração. */
export const FONTES_PUBLICACAO = [
  { id: "DJEN", nome: "DJEN (CNJ), inclusive atos judiciais do STJ", automatica: true },
  { id: "AASP", nome: "AASP (API de Intimações)", automatica: true },
  {
    id: "STF",
    nome: "DJe do STF",
    automatica: false,
    nota: "Sem API pública conhecida. Conferir no portal do STF.",
    link: "https://portal.stf.jus.br/",
  },
  {
    id: "DEOAB",
    nome: "Diário Eletrônico da OAB",
    automatica: false,
    nota: "Sem API pública conhecida. Conferir no portal da OAB.",
    link: "https://deoab.oab.org.br/",
  },
] as const;

type Resultado = { fonte: string; status: "OK" | "ERRO" | "DESLIGADA"; recebidas: number; novas: number; mensagem?: string };

async function registrar(horario: string | null, r: Resultado) {
  await db.consultaPublicacao.create({ data: { ...r, horario } });
  return r;
}

/** Consulta todas as fontes automáticas. Uma fonte com erro não impede as demais. */
export async function executarConsultas(horario: string | null = null) {
  const hoje = new Date();
  // Inclui o dia anterior: pega comunicações disponibilizadas depois da última consulta da véspera.
  const ontem = new Date(hoje.getTime() - 24 * 60 * 60 * 1000);
  const resultados: Resultado[] = [];

  if (process.env.DJEN_ATIVO === "false") {
    resultados.push(await registrar(horario, { fonte: "DJEN", status: "DESLIGADA", recebidas: 0, novas: 0, mensagem: "DJEN_ATIVO=false" }));
  } else {
    try {
      const oabs = await oabsMonitoradas();
      if (!oabs.length) {
        resultados.push(await registrar(horario, { fonte: "DJEN", status: "DESLIGADA", recebidas: 0, novas: 0, mensagem: "Nenhuma OAB cadastrada nos usuários nem em PUBLICACOES_OABS." }));
      } else {
        const r = await importarDjen(oabs, ontem, hoje);
        resultados.push(await registrar(horario, { fonte: "DJEN", status: "OK", ...r, mensagem: `OABs: ${oabs.map((o) => `${o.numero}/${o.uf}`).join(", ")}` }));
      }
    } catch (e) {
      resultados.push(await registrar(horario, { fonte: "DJEN", status: "ERRO", recebidas: 0, novas: 0, mensagem: (e as Error).message }));
    }
  }

  const chave = process.env.AASP_API_KEY;
  if (!chave) {
    resultados.push(await registrar(horario, { fonte: "AASP", status: "DESLIGADA", recebidas: 0, novas: 0, mensagem: "AASP_API_KEY não configurada." }));
  } else {
    try {
      resultados.push(await registrar(horario, { fonte: "AASP", status: "OK", ...(await importarIntimacoes(chave, hoje)) }));
    } catch (e) {
      resultados.push(await registrar(horario, { fonte: "AASP", status: "ERRO", recebidas: 0, novas: 0, mensagem: (e as Error).message }));
    }
  }

  const publicacoesVinculadas = await vincularPorNumero();
  return { horario, resultados, publicacoesVinculadas };
}
