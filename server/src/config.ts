// Load server/.env when present. Node's built-in loader avoids a dotenv dep.
try {
  process.loadEnvFile();
} catch {
  // No .env file is fine: defaults below cover local development.
}

const port = Number(process.env.PORT ?? 4000);
const isProduction = process.env.NODE_ENV === "production";
const authRateLimitMax = Number(process.env.AUTH_RATE_LIMIT_MAX ?? (isProduction ? 10 : 50));

export const config = {
  port: Number.isFinite(port) && port > 0 ? port : 4000,
  host: process.env.HOST ?? "0.0.0.0",
  databaseUrl:
    process.env.DATABASE_URL ?? "postgres://cinematch:cinematch@localhost:5433/cinematch",
  webOrigins: (process.env.WEB_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  sessionCookieName: "cinematch_session",
  sessionTtlDays: 30,
  authRateLimitMax:
    Number.isFinite(authRateLimitMax) && authRateLimitMax > 0 ? authRateLimitMax : 10,
  secureCookies: isProduction,
  isProduction,
};
