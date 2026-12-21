import { existsSync } from "node:fs";
import { defineConfig, env } from "prisma/config";

if (existsSync(".env.local")) process.loadEnvFile(".env.local") // local setup only.

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // migrations need a direct connection; the app itself keeps using the pooled DATABASE_URL
    url: process.env.DATABASE_URL_UNPOOLED ?? env("DATABASE_URL"),
  },
});
