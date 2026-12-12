FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node package.json *.mjs ./
COPY --chown=node:node public ./public
COPY --chown=node:node models ./models
COPY --chown=node:node docs ./docs
RUN mkdir -p /app/data && chown node:node /app/data
USER node
ENV HOST=0.0.0.0 PORT=3000 SENTINEL_DATA_DIR=/app/data
EXPOSE 3000
CMD ["node","server.mjs"]
