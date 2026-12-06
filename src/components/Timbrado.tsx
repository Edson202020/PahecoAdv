import { identidadeDoUsuario } from "@/lib/identidade-servidor";

/**
 * Timbrado nas páginas de impressão: cabeçalho no topo e rodapé no fim do documento.
 * Usa o timbrado do advogado indicado; sem timbrado próprio, o do escritório.
 */
export async function Timbrado({ usuarioId, onde }: { usuarioId: string; onde: "cabecalho" | "rodape" }) {
  const identidade = await identidadeDoUsuario(usuarioId);
  const imagem = onde === "cabecalho" ? identidade.timbradoCabecalho : identidade.timbradoRodape;
  if (!imagem) return null;
  return (
    <div className={`flex justify-center ${onde === "cabecalho" ? "pb-2" : "pt-6"}`} data-timbrado={onde}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imagem} alt={onde === "cabecalho" ? "Timbrado do escritório" : "Rodapé do timbrado"} className="max-h-36 max-w-full object-contain" />
    </div>
  );
}
