FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY dist ./dist
COPY server.js ./
USER node
EXPOSE 3000
CMD ["node","server.js"]
