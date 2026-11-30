# Stage 1: Build
# 22, igual que el CI: ahi se corren el lint, los tests y el build que valen para esta imagen
FROM node:22-alpine AS build
WORKDIR /app

# Evitar la descarga innecesaria del binario pesado de Cypress en Alpine durante la compilacion
ENV CYPRESS_INSTALL_BINARY=0

# Las dependencias primero para aprovechar cache de Docker
COPY package.json package-lock.json ./
RUN npm ci

# Vite mete estos valores en el JavaScript al compilar; los pasa el CD como build-args. La URL de la
# API no va: la UI le pide a su mismo origen, y el proxy de infra reparte las rutas
ARG VITE_AUTH0_DOMAIN
ARG VITE_AUTH0_CLIENT_ID
ARG VITE_AUTH0_AUDIENCE

ENV VITE_AUTH0_DOMAIN=$VITE_AUTH0_DOMAIN
ENV VITE_AUTH0_CLIENT_ID=$VITE_AUTH0_CLIENT_ID
ENV VITE_AUTH0_AUDIENCE=$VITE_AUTH0_AUDIENCE

# Copiar el codigo fuente y compilar
COPY . .
RUN npm run build

# Stage 2: Web Server
FROM nginx:alpine
WORKDIR /usr/share/nginx/html

# Limpiar index.html por defecto de nginx, conservando 50x.html
RUN rm -f /usr/share/nginx/html/index.html

# Copiar el build compilado
COPY --from=build /app/dist /usr/share/nginx/html

# Copiar configuracion de Nginx para SPA (React Router)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
