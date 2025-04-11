FROM node:20.11.1-alpine

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm i

RUN mkdir -p node_modules && chown -R node:node .

USER node

CMD npm run dev
