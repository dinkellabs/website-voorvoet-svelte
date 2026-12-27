# node:26.15.1-alpine pinned by digest for reproducible builds (Renovate/Dependabot can bump on a schedule).
# Do not go below 26.12.1: it is the first 26.x whose bundled CA store distrusts the compromised eMudhra intermediates (Oct 2026).
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS base
WORKDIR /app

# Stage 1: Builder
FROM base AS builder

# Copy package manifests first for better layer caching
COPY package.json pnpm-lock.yaml ./
COPY project.inlang ./project.inlang/
COPY messages ./messages/

# Node 26 images no longer ship corepack: install the pnpm version pinned in package.json
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
RUN pnpm install --frozen-lockfile

# Copy the rest of the source
COPY . .

RUN pnpm build

# Ship only what `node build` needs from the manifest. The build has no
# external imports: every package is a devDependency, so adapter-node bundles it.
RUN node -e "const { name, version, type } = require('./package.json'); require('fs').writeFileSync('./runtime-package.json', JSON.stringify({ name, version, type }, null, 2));"

# Stage 2: Runtime
FROM base AS runtime

# Create non-root user
RUN addgroup -S -g 1001 nodejs && \
    adduser -S -u 1001 -G nodejs sveltekit

COPY --from=builder --chown=sveltekit:nodejs /app/build ./build
COPY --from=builder --chown=sveltekit:nodejs /app/runtime-package.json ./package.json

USER sveltekit

EXPOSE 3000

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0

# busybox wget instead of `node -e fetch()`, which starts a second ~70 MB
# Node process on every check.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:3000/health"]

# The app keeps ~20 MB alive; without limits Node lets garbage pile up to
# several hundred MB before collecting it. NODE_OPTIONS is a default: a compose
# file sets its own heap size to match its `mem_limit`.
ENV NODE_OPTIONS=--max-old-space-size=128

CMD ["node", "--max-semi-space-size=2", "build"]
