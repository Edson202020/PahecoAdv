# Servidor do escritório (rede local). Na Vercel este arquivo não é usado.
# Imagem completa do Node: já traz openssl e certificados, que o Prisma usa.
FROM node:22-bookworm
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npx next build
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 TZ=America/Sao_Paulo
EXPOSE 3000
# Ao iniciar: aplica as migrações, garante o usuário sócio e os feriados, e sobe o sistema.
CMD ["sh", "-c", "npx prisma migrate deploy && npx tsx prisma/seed.ts && npx next start"]
