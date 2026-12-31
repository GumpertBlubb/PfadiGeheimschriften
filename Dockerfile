FROM node:24-slim AS build
WORKDIR /src
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run generate

FROM nginx:alpine
COPY --from=build /src/.output/public /usr/share/nginx/html
