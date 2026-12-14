FROM node:24-alpine3.23 AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:24-alpine3.23 AS development
WORKDIR /app
ENV NODE_ENV=development
COPY package*.json ./
RUN npm ci
EXPOSE 3333
CMD ["npm", "start"]

FROM node:24-alpine3.23 AS tests
WORKDIR /app
COPY package*.json ./
RUN npm ci
ENV NODE_ENV=test
COPY . .
RUN npx prisma generate
EXPOSE 3333
CMD ["npm", "start"]

# Este estágio tem de ser o ÚLTIMO do arquivo: o Render não deixa escolher o
# estágio, ele constrói o arquivo inteiro e publica o último.
FROM node:24-alpine3.23 AS production
WORKDIR /app
ENV NODE_ENV=production
# O Prisma usa o OpenSSL para escolher a versão certa do schema engine, que é
# quem roda as migrações. Sem ele, no Alpine, ele chuta uma versão que não existe.
RUN apk add --no-cache openssl
COPY package*.json ./
# Só as dependências de produção. O CLI do Prisma entra na mesma versão do
# package-lock, porque o "prisma migrate deploy" roda a partir desta imagem. O
# "--version" no fim derruba o build se o CLI ou o schema engine não rodarem.
RUN npm ci --omit=dev \
 && npm install --no-save --omit=dev prisma@"$(node -p "require('./package-lock.json').packages['node_modules/prisma'].version")" \
 && node_modules/.bin/prisma --version \
 && npm cache clean --force
COPY prisma7.config.ts ./
COPY prisma ./prisma
# O código fica com dono root (somente leitura para o app).
COPY --from=build /app/dist ./dist
# Única pasta que o processo consegue gravar. Num volume (compose) ou num disco
# persistente (Render), as evidências sobrevivem a uma nova versão da API.
ENV UPLOAD_DIR=/app/uploads
RUN mkdir -p "$UPLOAD_DIR" && chown node:node "$UPLOAD_DIR"
USER node
EXPOSE 3333
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT:-3333}/ready" || exit 1
CMD ["node", "dist/main.js"]