# CounterTalk — Node 20 + Python 3 + ffmpeg (needed for the sample-clip
# crop and WebM -> MP3 conversion in server.js).
FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 ffmpeg curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production
# Render injects PORT; server.js reads process.env.PORT.
EXPOSE 10000

CMD ["node", "server.js"]
