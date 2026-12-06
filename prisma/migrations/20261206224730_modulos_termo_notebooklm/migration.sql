-- AlterEnum
ALTER TYPE "ProvedorIA" ADD VALUE 'NOTEBOOKLM';

-- AlterTable
ALTER TABLE "ConexaoIA" ADD COLUMN     "termoAceitoEm" TIMESTAMP(3),
ALTER COLUMN "chaveCifrada" DROP NOT NULL,
ALTER COLUMN "chaveFinal" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Consultivo" ADD COLUMN     "notebookUrl" TEXT;

-- AlterTable
ALTER TABLE "Processo" ADD COLUMN     "notebookUrl" TEXT;

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "modulos" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "termoAceitoEm" TIMESTAMP(3),
ADD COLUMN     "termoAceitoPorId" TEXT;

-- CreateTable
CREATE TABLE "ConfiguracaoEscritorio" (
    "id" TEXT NOT NULL DEFAULT 'escritorio',
    "modulos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "termoAceitoEm" TIMESTAMP(3),
    "termoAceitoPorId" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfiguracaoEscritorio_pkey" PRIMARY KEY ("id")
);

-- Usuários já existentes continuam com todos os módulos opcionais que usavam.
UPDATE "Usuario" SET "modulos" = ARRAY['processos','publicacoes','consultivo','atendimentos','documentos','certidoes','leiloes','honorarios','relatorios','agentes']::TEXT[];
