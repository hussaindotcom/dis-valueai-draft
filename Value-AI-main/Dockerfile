FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24-alpine AS runtime

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    NITRO_HOST=0.0.0.0 \
    NITRO_PORT=8080 \
    VALUEAI_BACKEND_URL=http://valueai-backend:8000

WORKDIR /app

COPY --from=build --chown=1001:0 /app/.output ./.output

# Keep the image compatible with OpenShift's non-root execution model.
RUN chgrp -R 0 /app && chmod -R g=u /app

USER 1001

EXPOSE 8080

CMD ["node", ".output/server/index.mjs"]
