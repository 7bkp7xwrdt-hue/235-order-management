FROM node:22-alpine

ENV NODE_ENV=production

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# Files copied from a checkout with mode 600 would be unreadable for the
# "node" user. Make the app readable (not writable) for everyone; files stay
# owned by root, so the running app cannot modify its own code.
RUN chmod -R a+rX /app

# Folder for the optional JSON log file (LOG_FILE), writable only by the app user
RUN mkdir -p /var/log/235 && chown node:node /var/log/235

# Run as the unprivileged "node" user instead of root
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD wget -qO- http://127.0.0.1:${PORT:-3000}/health || exit 1

CMD ["node", "server.js"]
