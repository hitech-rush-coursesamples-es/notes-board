FROM node:26
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV GREETING="Tablero de notas en línea"
EXPOSE 3000
CMD ["node", "server.js"]
