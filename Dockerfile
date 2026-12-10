# One image: the Express server serves the API under /api and the built Angular app at /.

# ---- build ----
FROM node:26.15.0-slim AS build
WORKDIR /repo
COPY package.json package-lock.json .npmrc ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY app/package.json app/
RUN npm ci
COPY shared shared
COPY server server
COPY app app
RUN npm run build

# ---- runtime ----
FROM node:26.15.0-slim
ENV NODE_ENV=production \
    PORT=3000 \
    STATIC_DIR=/srv/app
WORKDIR /srv
COPY --from=build /repo/package.json /repo/package-lock.json /repo/.npmrc ./
COPY shared/package.json shared/
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server --include-workspace-root=false
COPY --from=build /repo/server/dist server/dist
COPY --from=build /repo/app/dist/GiftMeClient/browser /srv/app
USER node
EXPOSE 3000
# Needs DATABASE_URL and JWT_SECRET (see server/.env.example); TRUST_PROXY defaults to 1 behind a proxy.
CMD ["node", "server/dist/bin/www.js"]
