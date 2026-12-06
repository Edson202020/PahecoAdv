import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { formatarDataHora } from "@/lib/formatos";
import { MODULOS } from "@/lib/modulos";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { SeletorModulos } from "@/components/SeletorModulos";
import { AvisoResponsabilidade } from "@/components/AvisoResponsabilidade";
import { salvarConfiguracao } from "./acoes";

export default async function ConfiguracaoDoEscritorio() {
  await exigir("usuarios:gerenciar");
  const cfg = await db.configuracaoEscritorio.findUnique({ where: { id: "escritorio" } });
  const quem = cfg?.termoAceitoPorId ? await db.usuario.findUnique({ where: { id: cfg.termoAceitoPorId }, select: { nome: true } }) : null;
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Configuração do escritório</h1>
        <p className="mt-1 text-sm text-slate-600">
          Escolha os módulos que o escritório usa. Partes e clientes, Agenda, Financeiro e Secretária IA são os módulos principais e
          não podem ser retirados. Publicações entra automaticamente com Processos. Em <strong>Usuários</strong>, você define quais
          desses módulos cada pessoa vê.
        </p>
        {!cfg && <p className="mt-2 rounded bg-amber-50 p-2 text-sm text-amber-800">Configuração ainda não salva: por enquanto, todos os módulos estão liberados.</p>}
      </div>
      <Formulario acao={salvarConfiguracao} className="cartao space-y-4">
        <SeletorModulos marcados={cfg?.modulos ?? MODULOS.map((m) => m.id)} />
        <AvisoResponsabilidade aceito={cfg?.termoAceitoEm ? `Último aceite: ${formatarDataHora(cfg.termoAceitoEm)}${quem ? `, por ${quem.nome}` : ""}.` : null} />
        <BotaoEnviar>Salvar configuração</BotaoEnviar>
      </Formulario>
    </div>
  );
}
