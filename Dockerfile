FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY packages/agent-core/package.json packages/agent-core/
COPY packages/tools/package.json packages/tools/
COPY apps/demo/package.json apps/demo/
RUN npm ci
COPY . .
CMD ["sh", "docker/start.sh"]
