-- CreateTable
CREATE TABLE "ConsultaPublicacao" (
    "id" TEXT NOT NULL,
    "fonte" TEXT NOT NULL,
    "horario" TEXT,
    "status" TEXT NOT NULL,
    "recebidas" INTEGER NOT NULL DEFAULT 0,
    "novas" INTEGER NOT NULL DEFAULT 0,
    "mensagem" TEXT,
    "executadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsultaPublicacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ConsultaPublicacao_executadaEm_idx" ON "ConsultaPublicacao"("executadaEm");
