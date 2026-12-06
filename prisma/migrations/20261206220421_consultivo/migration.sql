-- CreateEnum
CREATE TYPE "StatusConsultivo" AS ENUM ('ABERTO', 'EM_ANDAMENTO', 'AGUARDANDO_CLIENTE', 'CONCLUIDO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "CobrancaConsultivo" AS ENUM ('POR_HORA', 'VALOR_FIXO', 'MENSAL', 'PRO_BONO');

-- AlterTable
ALTER TABLE "Compromisso" ADD COLUMN     "compartilhadoCliente" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "consultivoId" TEXT;

-- AlterTable
ALTER TABLE "Lancamento" ADD COLUMN     "consultivoId" TEXT;

-- CreateTable
CREATE TABLE "Consultivo" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "tipoServico" TEXT NOT NULL,
    "area" "AreaDireito" NOT NULL,
    "descricao" TEXT,
    "status" "StatusConsultivo" NOT NULL DEFAULT 'ABERTO',
    "clienteId" TEXT NOT NULL,
    "responsavelId" TEXT NOT NULL,
    "cobranca" "CobrancaConsultivo" NOT NULL DEFAULT 'POR_HORA',
    "valorHora" DECIMAL(12,2),
    "valorFixo" DECIMAL(14,2),
    "horasEstimadas" DECIMAL(8,2),
    "pasta" TEXT,
    "prazoEntrega" DATE,
    "concluidoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Consultivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Apontamento" (
    "id" TEXT NOT NULL,
    "consultivoId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "minutos" INTEGER NOT NULL,
    "atividade" TEXT NOT NULL,
    "faturavel" BOOLEAN NOT NULL DEFAULT true,
    "valorHora" DECIMAL(12,2),
    "faturadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Apontamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EtapaConsultivo" (
    "id" TEXT NOT NULL,
    "consultivoId" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "feita" BOOLEAN NOT NULL DEFAULT false,
    "feitaEm" TIMESTAMP(3),
    "feitaPor" TEXT,

    CONSTRAINT "EtapaConsultivo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Consultivo_status_responsavelId_idx" ON "Consultivo"("status", "responsavelId");

-- CreateIndex
CREATE INDEX "Apontamento_consultivoId_data_idx" ON "Apontamento"("consultivoId", "data");

-- AddForeignKey
ALTER TABLE "Compromisso" ADD CONSTRAINT "Compromisso_consultivoId_fkey" FOREIGN KEY ("consultivoId") REFERENCES "Consultivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lancamento" ADD CONSTRAINT "Lancamento_consultivoId_fkey" FOREIGN KEY ("consultivoId") REFERENCES "Consultivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consultivo" ADD CONSTRAINT "Consultivo_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consultivo" ADD CONSTRAINT "Consultivo_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Apontamento" ADD CONSTRAINT "Apontamento_consultivoId_fkey" FOREIGN KEY ("consultivoId") REFERENCES "Consultivo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Apontamento" ADD CONSTRAINT "Apontamento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtapaConsultivo" ADD CONSTRAINT "EtapaConsultivo_consultivoId_fkey" FOREIGN KEY ("consultivoId") REFERENCES "Consultivo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
