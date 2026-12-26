# Build nhiều tầng: tầng cuối chỉ chứa output standalone, không có mã nguồn,
# không có node_modules đầy đủ, không có pnpm.
FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Không cần biến môi trường nào lúc build: portal đã bỏ hẳn kết nối Postgres, và
# `GOVI_API_URL` có giá trị mặc định trong `lib/env.ts` nên bước validate không
# đổ. Giá trị thật lấy từ Secret Manager lúc chạy.
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0

# Chạy bằng user thường — container web không có lý do gì cần root.
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
