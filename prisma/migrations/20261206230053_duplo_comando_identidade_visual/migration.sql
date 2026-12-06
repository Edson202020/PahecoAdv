-- AlterTable
ALTER TABLE "ConfiguracaoEscritorio" ADD COLUMN     "corPrimaria" TEXT,
ADD COLUMN     "corSecundaria" TEXT,
ADD COLUMN     "duploComando" TEXT[] DEFAULT ARRAY['publicacoes', 'processos', 'casos']::TEXT[],
ADD COLUMN     "timbradoCabecalho" TEXT,
ADD COLUMN     "timbradoRodape" TEXT;

-- AlterTable
ALTER TABLE "Publicacao" ADD COLUMN     "excluidaEm" TIMESTAMP(3),
ADD COLUMN     "excluidaPorId" TEXT;

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "corPrimaria" TEXT,
ADD COLUMN     "corSecundaria" TEXT,
ADD COLUMN     "timbradoCabecalho" TEXT,
ADD COLUMN     "timbradoRodape" TEXT;
