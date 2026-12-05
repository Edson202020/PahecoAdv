-- CreateEnum
CREATE TYPE "EtapaAtendimento" AS ENUM ('NOVO', 'TRIAGEM', 'REUNIAO', 'PROPOSTA', 'FECHADO', 'PERDIDO');

-- CreateEnum
CREATE TYPE "StatusLeilao" AS ENUM ('EM_ANALISE', 'HABILITADO', 'ARREMATADO', 'VENDIDO', 'DESCARTADO');

-- CreateEnum
CREATE TYPE "StatusCertidao" AS ENUM ('PENDENTE', 'SOLICITADA', 'NEGATIVA', 'POSITIVA', 'INDISPONIVEL');

-- AlterTable
ALTER TABLE "Atendimento" ADD COLUMN     "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "etapa" "EtapaAtendimento" NOT NULL DEFAULT 'NOVO',
ADD COLUMN     "motivoPerda" TEXT,
ADD COLUMN     "origem" TEXT,
ADD COLUMN     "telefone" TEXT;

-- CreateTable
CREATE TABLE "Leilao" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "status" "StatusLeilao" NOT NULL DEFAULT 'EM_ANALISE',
    "direitos" BOOLEAN NOT NULL DEFAULT false,
    "leiloeiro" TEXT,
    "leiloeiroMatricula" TEXT,
    "site" TEXT,
    "leiloeiroTelefone" TEXT,
    "leiloeiroEmail" TEXT,
    "loginArrematante" TEXT,
    "tipoImovel" TEXT,
    "matricula" TEXT,
    "cartorio" TEXT,
    "area" DECIMAL(12,2),
    "descricao" TEXT,
    "endereco" TEXT,
    "cidade" TEXT,
    "uf" TEXT,
    "cep" TEXT,
    "ocupacao" TEXT,
    "ocupante" TEXT,
    "condicaoOcupante" TEXT,
    "valorAvaliacao" DECIMAL(14,2),
    "data1" TIMESTAMP(3),
    "minimo1" DECIMAL(14,2),
    "data2" TIMESTAMP(3),
    "minimo2" DECIMAL(14,2),
    "pagamento" TEXT,
    "observacoes" TEXT,
    "lance" DECIMAL(14,2),
    "comissaoPct" DECIMAL(6,3) NOT NULL DEFAULT 5,
    "itbiPct" DECIMAL(6,3) NOT NULL DEFAULT 3,
    "registroPct" DECIMAL(6,3) NOT NULL DEFAULT 1,
    "imissaoPct" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "manutencaoMensal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "manutencaoMeses" INTEGER NOT NULL DEFAULT 0,
    "vendaPrevista" DECIMAL(14,2),
    "despesaVendaPct" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "irModo" TEXT NOT NULL DEFAULT 'PF',
    "irPct" DECIMAL(6,3) NOT NULL DEFAULT 15,
    "processoId" TEXT,
    "clienteId" TEXT,
    "responsavelId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Leilao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PedidoCertidao" (
    "id" TEXT NOT NULL,
    "tipo" "TipoPessoa" NOT NULL,
    "nome" TEXT NOT NULL,
    "cpfCnpj" TEXT NOT NULL,
    "dados" JSONB,
    "finalidade" TEXT,
    "clienteId" TEXT,
    "solicitanteId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PedidoCertidao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemCertidao" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "orgao" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "status" "StatusCertidao" NOT NULL DEFAULT 'PENDENTE',
    "protocolo" TEXT,
    "validade" DATE,
    "observacao" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ItemCertidao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Leilao_status_idx" ON "Leilao"("status");

-- CreateIndex
CREATE INDEX "ItemCertidao_pedidoId_idx" ON "ItemCertidao"("pedidoId");

-- CreateIndex
CREATE INDEX "Atendimento_etapa_idx" ON "Atendimento"("etapa");

-- AddForeignKey
ALTER TABLE "Leilao" ADD CONSTRAINT "Leilao_processoId_fkey" FOREIGN KEY ("processoId") REFERENCES "Processo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Leilao" ADD CONSTRAINT "Leilao_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Leilao" ADD CONSTRAINT "Leilao_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoCertidao" ADD CONSTRAINT "PedidoCertidao_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoCertidao" ADD CONSTRAINT "PedidoCertidao_solicitanteId_fkey" FOREIGN KEY ("solicitanteId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemCertidao" ADD CONSTRAINT "ItemCertidao_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "PedidoCertidao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
