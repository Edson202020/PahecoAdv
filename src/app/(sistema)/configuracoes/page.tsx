import { db } from "@/lib/db";
import { exigirPagina } from "@/lib/auth";
import { formatarDataHora } from "@/lib/formatos";
import { MODULOS } from "@/lib/modulos";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { SeletorModulos } from "@/components/SeletorModulos";
import { AvisoResponsabilidade } from "@/components/AvisoResponsabilidade";
import { CamposIdentidade } from "@/components/CamposIdentidade";
import { ALVOS_DUPLO_COMANDO, PADRAO_DUPLO_COMANDO, PALAVRA_CONFIRMACAO } from "@/lib/duplo-comando";
import { salvarConfiguracao } from "./acoes";

export default async function ConfiguracaoDoEscritorio() {
  await exigirPagina("usuarios:gerenciar");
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
        <fieldset className="space-y-2 rounded-md border border-slate-200 p-3" data-duplo-config>
          <legend className="px-1 font-semibold">Duplo comando nas exclusões</legend>
          <p className="text-sm text-slate-600">
            Com o duplo comando, excluir exige abrir a confirmação, marcar a caixa de ciência e digitar <strong>{PALAVRA_CONFIRMACAO}</strong>.
            Sem ele, basta uma confirmação simples. Recomendado manter ligado.
          </p>
          {(Object.entries(ALVOS_DUPLO_COMANDO) as [keyof typeof ALVOS_DUPLO_COMANDO, string][]).map(([alvo, rotulo]) => (
            <label key={alvo} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="duploComando" value={alvo} defaultChecked={(cfg?.duploComando ?? PADRAO_DUPLO_COMANDO).includes(alvo)} />
              Exigir duplo comando para excluir {rotulo.toLowerCase()}
            </label>
          ))}
        </fieldset>
        <CamposIdentidade
          inicial={cfg}
          explicacao="O timbrado do escritório sai nos documentos gerados em Word e nas páginas de impressão; as cores mudam o visual do sistema para todos. O advogado que cadastrar timbrado ou cores próprios (em Usuários) usa os dele."
        />
        <AvisoResponsabilidade aceito={cfg?.termoAceitoEm ? `Último aceite: ${formatarDataHora(cfg.termoAceitoEm)}${quem ? `, por ${quem.nome}` : ""}.` : null} />
        <BotaoEnviar>Salvar configuração</BotaoEnviar>
      </Formulario>
    </div>
  );
}
