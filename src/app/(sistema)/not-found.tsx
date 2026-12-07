import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <div className="mx-auto mt-10 max-w-lg">
      <div className="cartao space-y-3 text-center">
        <p className="text-4xl font-semibold text-marca-600">404</p>
        <h1 className="text-xl font-semibold">Página não encontrada</h1>
        <p className="text-sm text-slate-600">O endereço não existe ou o registro foi excluído.</p>
        <Link href="/" className="botao">Voltar ao painel</Link>
      </div>
    </div>
  );
}
