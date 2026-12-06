"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode, podeEditarProcesso } from "@/lib/permissoes";
import { registrar } from "@/lib/auditoria";
import { TAREFAS_IA, agentePorId, filtrarAgentes } from "@/lib/agentes";
import { carregarConexoes, contextoConsultivo, contextoProcesso, executarConsulta } from "@/lib/agentes-servidor";
import type { EstadoForm } from "@/components/Formulario";

export type Pasta = "processo" | "consultivo";

const caminho = (tipo: Pasta, id: string) => (tipo === "processo" ? `/processos/${id}` : `/consultivo/${id}`);

async function carregar(tipo: Pasta, id: string) {
  return tipo === "processo"
    ? db.processo.findUnique({ where: { id }, select: { id: true, responsavelId: true, agentes: true } })
    : db.consultivo.findUnique({ where: { id }, select: { id: true, responsavelId: true, agentes: true } });
}

/** Grava o núcleo de agentes da pasta (caixas de seleção). */
export async function salvarNucleo(tipo: Pasta, id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await usuarioAtual();
  const pasta = await carregar(tipo, id);
  if (!pasta) return { erro: "Pasta não encontrada." };
  if (!podeEditarProcesso(usuario.perfil, usuario.id, pasta.responsavelId)) {
    return { erro: "Só o responsável pela pasta ou um sócio pode alterar o núcleo." };
  }
  const agentes = filtrarAgentes(dados.getAll("agentes").map(String));
  if (tipo === "processo") await db.processo.update({ where: { id }, data: { agentes } });
  else await db.consultivo.update({ where: { id }, data: { agentes } });
  await registrar(usuario.id, "nucleo_agentes", tipo === "processo" ? "Processo" : "Consultivo", id, { agentes });
  revalidatePath(caminho(tipo, id));
  revalidatePath("/agentes");
  return { ok: agentes.length ? `Núcleo salvo com ${agentes.length} agente(s).` : "Núcleo esvaziado." };
}

/** Consulta um agente do núcleo ou reúne todos os agentes escolhidos. */
export async function consultarNucleo(tipo: Pasta, id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "agentes:consultar")) return { erro: "Seu perfil não consulta os agentes." };
  const pasta = await carregar(tipo, id);
  if (!pasta) return { erro: "Pasta não encontrada." };

  const reuniao = dados.get("modo") === "reuniao";
  const tarefa = String(dados.get("tarefa") ?? "");
  if (!TAREFAS_IA.includes(tarefa)) return { erro: "Escolha a tarefa." };
  const pergunta = String(dados.get("pergunta") ?? "").trim();
  if (pergunta.length < 10) return { erro: "Descreva o pedido com um pouco mais de detalhe." };
  if (pergunta.length > 20000) return { erro: "Pedido longo demais (máximo de 20 mil caracteres)." };

  let agentes: string[];
  if (reuniao) {
    agentes = filtrarAgentes(dados.getAll("participantes").map(String)).filter((a) => pasta.agentes.includes(a));
    if (agentes.length < 2) return { erro: "Para a reunião, marque ao menos dois agentes do núcleo." };
  } else {
    const a = String(dados.get("agente") ?? "");
    if (!agentePorId(a)) return { erro: "Escolha o agente." };
    agentes = [a];
  }

  const conexoes = await carregarConexoes(dados.getAll("sistemas").map(String), usuario.id);
  if (!conexoes.length) return { erro: "Escolha ao menos um sistema de IA (cadastre em Agentes especialistas > Sistemas de IA)." };
  if (conexoes.length > 3) return { erro: "Escolha no máximo três sistemas de IA por consulta." };
  if (conexoes.length * agentes.length > 12) return { erro: "Consulta grande demais: reduza os agentes ou os sistemas (máximo de 12 respostas)." };

  const incluiuDados = dados.get("incluirDados") === "1";
  const contexto = incluiuDados ? await (tipo === "processo" ? contextoProcesso(id) : contextoConsultivo(id)) : "";
  const r = await executarConsulta({ agentes, conexoes, usuarioId: usuario.id, tarefa, pergunta, contexto, reuniao });

  const c = await db.consultaIA.create({
    data: {
      processoId: tipo === "processo" ? id : null,
      consultivoId: tipo === "consultivo" ? id : null,
      usuarioId: usuario.id,
      modo: reuniao ? "reuniao" : "individual",
      tarefa,
      pergunta,
      agentes,
      pareceres: r.pareceres,
      sintese: r.sintese,
      modelo: r.modelo,
      incluiuDados,
      sistemas: conexoes.map((c) => c.nome),
      erro: r.erro,
    },
  });
  await registrar(usuario.id, "consultar_agentes", "ConsultaIA", c.id, { tipo, pasta: id, agentes, incluiuDados, sistemas: conexoes.map((c) => c.provedor) });
  revalidatePath(caminho(tipo, id));
  if (r.erro && !r.pareceres.some((p) => p.texto && !p.erro)) return { erro: r.erro };
  return { ok: reuniao ? "Reunião concluída. Veja a síntese e os pareceres abaixo." : "Parecer recebido. Veja abaixo." };
}

export async function excluirConsulta(consultaId: string) {
  const usuario = await usuarioAtual();
  const c = await db.consultaIA.findUnique({ where: { id: consultaId } });
  if (!c) return;
  if (c.usuarioId !== usuario.id && !pode(usuario.perfil, "processos:editar_todos")) return;
  await db.consultaIA.delete({ where: { id: consultaId } });
  await registrar(usuario.id, "excluir", "ConsultaIA", consultaId, {});
  revalidatePath(c.processoId ? `/processos/${c.processoId}` : `/consultivo/${c.consultivoId}`);
}
