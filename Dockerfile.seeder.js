FROM node:18-alpine

RUN apk add --update dumb-init curl

# Avoid zombie processes, handle signal forwarding
ENTRYPOINT ["dumb-init", "--"]

WORKDIR /app

# Install only the atproto API package
RUN npm install @atproto/api

# Copy the simple seeder
COPY packages/dev-env/src/seed/simple-seeder.js ./seeder.js

ENV NODE_ENV=production

# https://github.com/nodejs/docker-node/blob/master/docs/BestPractices.md#non-root-user
USER node
CMD ["node", "seeder.js"]

LABEL org.opencontainers.image.source=https://github.com/bluesky-social/atproto
LABEL org.opencontainers.image.description="ATP Simple Database Seeder"
LABEL org.opencontainers.image.licenses=MIT
