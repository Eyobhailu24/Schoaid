FROM node:24-alpine AS build
WORKDIR /app
COPY website/package*.json ./
RUN npm ci --include=dev
COPY website/ ./
ARG BACKEND_URL=http://backend:4000
ENV BACKEND_URL=${BACKEND_URL}
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node","server.js"]
