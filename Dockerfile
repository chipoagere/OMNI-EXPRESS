# OMNI EXPRESS — the web app (dashboards + webhook + APIs).
# The ledger file lives on a mounted volume via OMNI_DATA_FILE.
FROM node:20-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/next.config.mjs ./
COPY --from=build /app/src ./src
COPY --from=build /app/tsconfig.json ./
RUN mkdir -p /data
ENV OMNI_DATA_FILE=/data/omni-data.json
EXPOSE 3000
CMD ["npx", "next", "start", "-p", "3000"]
