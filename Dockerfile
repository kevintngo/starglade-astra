FROM node:24-bookworm-slim
WORKDIR /srv/astra
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-fund --no-audit && npm cache clean --force
COPY server/ ./server/
COPY assets/ ./assets/
COPY art/ ./art/
COPY index.html favicon.ico favicon.svg play.webmanifest site-index.json starglade.jpg sw.js third-party.txt ./
USER node
EXPOSE 3000
CMD ["node", "server/start.mjs"]
