FROM node:20.11.1-alpine

WORKDIR /app


COPY package.json package-lock.json ./

RUN npm i

COPY . ./

CMD npm run dev
