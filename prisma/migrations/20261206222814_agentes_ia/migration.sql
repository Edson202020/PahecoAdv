-- AlterTable
ALTER TABLE "Consultivo" ADD COLUMN     "agentes" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Processo" ADD COLUMN     "agentes" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "ConsultaIA" (
    "id" TEXT NOT NULL,
    "processoId" TEXT,
    "consultivoId" TEXT,
    "usuarioId" TEXT NOT NULL,
    "modo" TEXT NOT NULL,
    "tarefa" TEXT NOT NULL,
    "pergunta" TEXT NOT NULL,
    "agentes" TEXT[],
    "pareceres" JSONB NOT NULL,
    "sintese" TEXT,
    "modelo" TEXT,
    "incluiuDados" BOOLEAN NOT NULL DEFAULT true,
    "erro" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsultaIA_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ConsultaIA_processoId_criadoEm_idx" ON "ConsultaIA"("processoId", "criadoEm");

-- CreateIndex
CREATE INDEX "ConsultaIA_consultivoId_criadoEm_idx" ON "ConsultaIA"("consultivoId", "criadoEm");

-- AddForeignKey
ALTER TABLE "ConsultaIA" ADD CONSTRAINT "ConsultaIA_processoId_fkey" FOREIGN KEY ("processoId") REFERENCES "Processo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsultaIA" ADD CONSTRAINT "ConsultaIA_consultivoId_fkey" FOREIGN KEY ("consultivoId") REFERENCES "Consultivo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsultaIA" ADD CONSTRAINT "ConsultaIA_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
