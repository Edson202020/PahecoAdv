-- AlterTable
ALTER TABLE "MensagemWhatsapp" ADD COLUMN     "midiaDados" BYTEA,
ADD COLUMN     "midiaTipo" TEXT,
ADD COLUMN     "transcricao" TEXT,
ADD COLUMN     "transcricaoErro" TEXT,
ADD COLUMN     "transcricaoStatus" TEXT;
