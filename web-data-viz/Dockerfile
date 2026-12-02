FROM node:22-bookworm-slim

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ENV APP_PORT=3333
ENV APP_HOST=0.0.0.0
ENV AMBIENTE_PROCESSO=producao

EXPOSE 3333

CMD ["npm", "start"]