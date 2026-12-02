# Le contexte de build est le dossier stack (pour voir le paquet ui). Deux étapes : la page de House Sync
# (React, sync/web) est compilée dans la première avec le paquet ui qu'elle consomme en source (lien ../../ui) ;
# la seconde ne garde que le script et le dossier web compilé, qu'il sert lui-même sur le port 8081.
FROM node:24-alpine AS web
# Même disposition que le dépôt (/repo/code/stack/…, /repo/docs) : l'onglet Documentation lit les README de docs/ par un chemin relatif
# à sync/web. `house-docs` est une copie de docs/ que deploy.sh envoie à côté des sources (docs/ est hors du contexte de build).
WORKDIR /repo/code/stack
COPY ui ./ui
COPY house-docs /repo/docs
COPY sync/web/package.json sync/web/package-lock.json ./sync/web/
WORKDIR /repo/code/stack/sync/web
RUN npm ci
COPY sync/web ./
RUN npm run build

FROM node:24-alpine
WORKDIR /app
COPY sync/package.json ./
COPY sync/src ./src
COPY --from=web /repo/code/stack/sync/web/dist ./web
USER node
CMD ["node", "src/index.ts"]
