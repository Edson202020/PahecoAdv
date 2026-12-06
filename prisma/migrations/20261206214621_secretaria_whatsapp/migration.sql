-- CreateEnum
CREATE TYPE "StatusMensagem" AS ENUM ('NOVA', 'TRIADA', 'ARQUIVADA');

-- AlterEnum
ALTER TYPE "TipoCompromisso" ADD VALUE 'LEMBRETE';

-- AlterTable
ALTER TABLE "Compromisso" ADD COLUMN     "mensagemId" TEXT;

-- CreateTable
CREATE TABLE "MensagemWhatsapp" (
    "id" TEXT NOT NULL,
    "waId" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "nomeContato" TEXT,
    "tipo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "midiaId" TEXT,
    "recebidaEm" TIMESTAMP(3) NOT NULL,
    "status" "StatusMensagem" NOT NULL DEFAULT 'NOVA',
    "clienteId" TEXT,
    "processoId" TEXT,
    "atendimentoId" TEXT,
    "triadaPorId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MensagemWhatsapp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MensagemWhatsapp_waId_key" ON "MensagemWhatsapp"("waId");

-- CreateIndex
CREATE INDEX "MensagemWhatsapp_status_recebidaEm_idx" ON "MensagemWhatsapp"("status", "recebidaEm");

-- CreateIndex
CREATE INDEX "MensagemWhatsapp_telefone_idx" ON "MensagemWhatsapp"("telefone");

-- AddForeignKey
ALTER TABLE "Compromisso" ADD CONSTRAINT "Compromisso_mensagemId_fkey" FOREIGN KEY ("mensagemId") REFERENCES "MensagemWhatsapp"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MensagemWhatsapp" ADD CONSTRAINT "MensagemWhatsapp_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MensagemWhatsapp" ADD CONSTRAINT "MensagemWhatsapp_processoId_fkey" FOREIGN KEY ("processoId") REFERENCES "Processo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MensagemWhatsapp" ADD CONSTRAINT "MensagemWhatsapp_atendimentoId_fkey" FOREIGN KEY ("atendimentoId") REFERENCES "Atendimento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MensagemWhatsapp" ADD CONSTRAINT "MensagemWhatsapp_triadaPorId_fkey" FOREIGN KEY ("triadaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
