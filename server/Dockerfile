# Máy chủ đăng nhập Bảng Lương AZ (Node + pg). App HTML gắn vào từ ngoài: /app/www/Bang_luong_AZ.html
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
COPY scripts ./scripts
COPY public ./public
USER node
EXPOSE 3000
CMD ["node", "src/index.mjs"]
