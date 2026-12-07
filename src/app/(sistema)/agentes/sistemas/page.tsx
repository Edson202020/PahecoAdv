import Link from "next/link";
import { db } from "@/lib/db";
import { exigirPagina } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { formatarData } from "@/lib/formatos";
import { PROVEDORES, conexaoServidor } from "@/lib/ia";
import { Formulario } from "@/components/Formulario";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { FormConexaoIA } from "@/components/FormConexaoIA";
import { alternarConexao, excluirConexao, salvarConexao, testarConexao, tornarPadrao } from "../config-acoes";

export default async function SistemasIA() {
  const usuario = await exigirPagina("agentes:consultar");
  const ehSocio = pode(usuario.perfil, "usuarios:gerenciar");
  const conexoes = await db.conexaoIA.findMany({
    where: { OR: [{ usuarioId: usuario.id }, { usuarioId: null }] },
    orderBy: [{ usuarioId: "asc" }, { nome: "asc" }],
    select: { id: true, nome: true, provedor: true, modelo: true, urlBase: true, chaveFinal: true, usuarioId: true, ativo: true, padrao: true, criadoEm: true },
  });
  const srv = conexaoServidor();
  const grupos = [
    { titulo: "Do meu login", lista: conexoes.filter((c) => c.usuarioId), edita: true },
    { titulo: "Do escritório", lista: conexoes.filter((c) => !c.usuarioId), edita: ehSocio },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/agentes" className="link text-sm">Agentes especialistas</Link>
        <h1 className="text-2xl font-semibold">Sistemas de IA</h1>
        <p className="mt-1 text-sm text-slate-600">
          Conecte os sistemas que os agentes podem usar: Claude, ChatGPT, Gemini, NotebookLM ou outro serviço com API no formato OpenAI.
          A conexão fica vinculada ao <strong>seu login</strong> (só você usa, com a sua chave e a sua conta) ou ao{" "}
          <strong>escritório</strong> (cadastrada pelo sócio, disponível a todos). Na consulta você escolhe um ou vários sistemas
          e pode comparar as respostas.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          A ligação é feita pela <strong>chave de API</strong> de cada serviço, cobrada pelo uso na conta de quem a gerou. As
          assinaturas de uso pessoal (Claude Pro, ChatGPT Plus, Gemini Advanced) não dão acesso por API.
        </p>
      </div>

      {grupos.map((g) => (
        <section key={g.titulo} className="cartao">
          <h2 className="mb-2 font-semibold">{g.titulo}</h2>
          <div className="overflow-x-auto"><table className="tabela">
            <thead><tr><th>Nome</th><th>Sistema</th><th>Modelo</th><th>Chave</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {g.titulo === "Do escritório" && srv && (
                <tr><td>{srv.nome}</td><td>{PROVEDORES.ANTHROPIC.nome}</td><td>{srv.modelo}</td><td className="text-xs">variável ANTHROPIC_API_KEY</td><td>ativa</td><td /></tr>
              )}
              {g.lista.map((c) => (
                <tr key={c.id}>
                  <td>{c.nome}{c.padrao && <span className="ml-1 rounded bg-blue-100 px-1 text-xs text-blue-800">padrão</span>}</td>
                  <td>{PROVEDORES[c.provedor].nome}</td>
                  <td className="text-xs">{c.provedor === "NOTEBOOKLM" ? "" : (c.modelo ?? "padrão")}{c.urlBase && <div className="text-slate-500">{c.urlBase}</div>}</td>
                  <td className="text-xs">{c.chaveFinal ? `final ${c.chaveFinal}` : "sem chave (link)"}<div className="text-slate-500">{formatarData(c.criadoEm)}</div></td>
                  <td>{c.ativo ? "ativa" : "desativada"}</td>
                  <td className="space-y-1 text-xs">
                    {g.edita && (
                      <>
                        <Formulario acao={testarConexao.bind(null, c.id)} className="space-y-1">
                          <button type="submit" className="link">Testar</button>
                        </Formulario>
                        <div className="flex gap-2">
                          {!c.padrao && c.provedor !== "NOTEBOOKLM" && <form action={tornarPadrao.bind(null, c.id)}><button className="link">Tornar padrão</button></form>}
                          <form action={alternarConexao.bind(null, c.id)}><button className="link">{c.ativo ? "Desativar" : "Ativar"}</button></form>
                          <form action={excluirConexao.bind(null, c.id)}><BotaoConfirmar mensagem="Excluir esta conexão e a chave guardada?" className="text-red-700 hover:underline">Excluir</BotaoConfirmar></form>
                        </div>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {!g.lista.length && !(g.titulo === "Do escritório" && srv) && (
                <tr><td colSpan={6} className="py-3 text-center text-slate-500">Nenhuma conexão.</td></tr>
              )}
            </tbody>
          </table></div>
        </section>
      ))}

      <section className="cartao">
        <h2 className="mb-2 font-semibold">Conectar sistema de IA</h2>
        <FormConexaoIA
          acao={salvarConexao}
          podeEscritorio={ehSocio}
          provedores={Object.entries(PROVEDORES).map(([id, p]) => ({ id, ...p }))}
        />
      </section>
    </div>
  );
}
