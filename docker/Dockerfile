FROM node:20-alpine

WORKDIR /app

# Dependencies zuerst, damit Docker-Layer-Caching greift, wenn nur Source-Files
# sich aendern.
COPY app/package.json app/package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Restliche App
COPY app/ ./

EXPOSE 5173

# Dev-Server bindet 0.0.0.0, damit Host-Port-Mapping funktioniert.
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
