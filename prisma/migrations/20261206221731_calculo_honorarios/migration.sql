-- CreateEnum
CREATE TYPE "StatusCalculo" AS ENUM ('RASCUNHO', 'ENVIADO', 'APROVADO', 'RECUSADO');

-- CreateEnum
CREATE TYPE "TipoItemCalculo" AS ENUM ('HORAS', 'HONORARIO_FIXO', 'DESLOCAMENTO', 'CUSTO_ADMINISTRATIVO', 'DESPESA');

-- AlterTable
ALTER TABLE "Apontamento" ADD COLUMN     "calculoId" TEXT,
ADD COLUMN     "processoId" TEXT,
ALTER COLUMN "consultivoId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Lancamento" ADD COLUMN     "calculoId" TEXT;

-- CreateTable
CREATE TABLE "CalculoHonorarios" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "status" "StatusCalculo" NOT NULL DEFAULT 'RASCUNHO',
    "clienteId" TEXT NOT NULL,
    "processoId" TEXT,
    "consultivoId" TEXT,
    "elaboradoPorId" TEXT NOT NULL,
    "desconto" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "parcelas" INTEGER NOT NULL DEFAULT 1,
    "primeiroVencimento" DATE,
    "validade" DATE,
    "observacoes" TEXT,
    "aprovadoEm" DATE,
    "aprovadoPor" TEXT,
    "formaAprovacao" TEXT,
    "registradoPorId" TEXT,
    "registradoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalculoHonorarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemCalculo" (
    "id" TEXT NOT NULL,
    "calculoId" TEXT NOT NULL,
    "tipo" "TipoItemCalculo" NOT NULL,
    "descricao" TEXT NOT NULL,
    "quantidade" DECIMAL(10,2) NOT NULL,
    "valorUnitario" DECIMAL(14,2) NOT NULL,
    "apontamentoId" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ItemCalculo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CalculoHonorarios_clienteId_status_idx" ON "CalculoHonorarios"("clienteId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ItemCalculo_apontamentoId_key" ON "ItemCalculo"("apontamentoId");

-- CreateIndex
CREATE INDEX "Apontamento_processoId_data_idx" ON "Apontamento"("processoId", "data");

-- AddForeignKey
ALTER TABLE "Lancamento" ADD CONSTRAINT "Lancamento_calculoId_fkey" FOREIGN KEY ("calculoId") REFERENCES "CalculoHonorarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Apontamento" ADD CONSTRAINT "Apontamento_processoId_fkey" FOREIGN KEY ("processoId") REFERENCES "Processo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Apontamento" ADD CONSTRAINT "Apontamento_calculoId_fkey" FOREIGN KEY ("calculoId") REFERENCES "CalculoHonorarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculoHonorarios" ADD CONSTRAINT "CalculoHonorarios_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculoHonorarios" ADD CONSTRAINT "CalculoHonorarios_processoId_fkey" FOREIGN KEY ("processoId") REFERENCES "Processo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculoHonorarios" ADD CONSTRAINT "CalculoHonorarios_consultivoId_fkey" FOREIGN KEY ("consultivoId") REFERENCES "Consultivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculoHonorarios" ADD CONSTRAINT "CalculoHonorarios_elaboradoPorId_fkey" FOREIGN KEY ("elaboradoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculoHonorarios" ADD CONSTRAINT "CalculoHonorarios_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemCalculo" ADD CONSTRAINT "ItemCalculo_calculoId_fkey" FOREIGN KEY ("calculoId") REFERENCES "CalculoHonorarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
