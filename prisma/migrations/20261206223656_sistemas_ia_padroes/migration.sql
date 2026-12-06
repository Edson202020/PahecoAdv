-- CreateEnum
CREATE TYPE "ProvedorIA" AS ENUM ('ANTHROPIC', 'OPENAI', 'GEMINI', 'COMPATIVEL');

-- AlterTable
ALTER TABLE "ConsultaIA" ADD COLUMN     "sistemas" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "ConexaoIA" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "provedor" "ProvedorIA" NOT NULL,
    "modelo" TEXT,
    "urlBase" TEXT,
    "chaveCifrada" TEXT NOT NULL,
    "chaveFinal" TEXT NOT NULL,
    "usuarioId" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "padrao" BOOLEAN NOT NULL DEFAULT false,
    "criadoPorId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConexaoIA_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PadraoAgente" (
    "id" TEXT NOT NULL,
    "agente" TEXT NOT NULL,
    "usuarioId" TEXT,
    "instrucoes" TEXT NOT NULL,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PadraoAgente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ConexaoIA_usuarioId_idx" ON "ConexaoIA"("usuarioId");

-- CreateIndex
CREATE INDEX "PadraoAgente_agente_usuarioId_idx" ON "PadraoAgente"("agente", "usuarioId");

-- AddForeignKey
ALTER TABLE "ConexaoIA" ADD CONSTRAINT "ConexaoIA_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PadraoAgente" ADD CONSTRAINT "PadraoAgente_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
