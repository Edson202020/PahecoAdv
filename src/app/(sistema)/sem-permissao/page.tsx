import Link from "next/link";

export default function SemPermissao() {
  return (
    <div className="mx-auto mt-10 max-w-lg">
      <div className="cartao space-y-3 text-center">
        <p className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-2xl text-amber-700" aria-hidden>!</p>
        <h1 className="text-xl font-semibold">Acesso não permitido</h1>
        <p className="text-sm text-slate-600">Seu perfil não tem permissão para esta tela. Se precisar dela, peça ao sócio administrador.</p>
        <Link href="/" className="botao">Voltar ao painel</Link>
      </div>
    </div>
  );
}
