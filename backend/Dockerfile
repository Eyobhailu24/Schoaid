FROM node:24-alpine
WORKDIR /app/backend
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY src/ ./src/
COPY drizzle/ ./drizzle/
COPY database/ ./database/
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000
USER node
EXPOSE 4000
CMD ["npm","start"]
