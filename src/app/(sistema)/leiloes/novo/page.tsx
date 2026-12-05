import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { exigir } from "@/lib/auth";
import { CamposLeilao } from "../CamposLeilao";
import { criarLeilao } from "../acoes";
import { opcoesLeilao } from "../opcoes";

export default async function NovoLeilao() {
  const usuario = await exigir("leiloes:gerenciar");
  const opcoes = await opcoesLeilao();
  return (
    <div className="max-w-5xl space-y-4">
      <h1 className="text-2xl font-semibold">Novo leilão</h1>
      <Formulario acao={criarLeilao}>
        <CamposLeilao {...opcoes} usuarioPadrao={usuario.id} />
        <BotaoEnviar>Cadastrar leilão</BotaoEnviar>
      </Formulario>
    </div>
  );
}
