FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY server.js ./
ENV PORT=1234 HOST=0.0.0.0
EXPOSE 1234
CMD ["node", "server.js"]
