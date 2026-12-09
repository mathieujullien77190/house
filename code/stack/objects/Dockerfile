# La galerie des objets 3D : des fichiers statiques seulement, servis en HTTPS avec le certificat de la maison sur le port 8082.
# Le contexte de build est le dossier stack : la galerie lit les couleurs du paquet ui et les photos de la WebApp.
FROM node:24-alpine AS build
WORKDIR /build
COPY ui/src/tokens.css ./ui/src/tokens.css
# Les photos des tableaux de la maison, montrés par la galerie.
COPY web/public/house3d ./web/public/house3d
COPY objects/package.json objects/package-lock.json ./objects/
WORKDIR /build/objects
RUN npm ci
COPY objects ./
RUN npm run build

# nginx sans droits root (utilisateur 101) : il lit le certificat et sa clé, pas la clé de l'autorité de la maison (mode 600).
FROM nginxinc/nginx-unprivileged:alpine
COPY objects/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /build/objects/dist /usr/share/nginx/html
EXPOSE 8082
