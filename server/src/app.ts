import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance } from "fastify";
import { ZodError } from "zod";

import { registerAuthRoutes } from "./auth/routes.js";
import { config } from "./config.js";
import { isHttpError } from "./errors.js";
import { registerInteractionRoutes } from "./interactions/routes.js";
import { registerProfileRoutes } from "./profiles/routes.js";

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: config.isProduction
      ? true
      : {
          transport: {
            target: "pino-pretty",
            options: { translateTime: "HH:MM:ss", ignore: "pid,hostname" },
          },
        },
    trustProxy: true,
  });

  await app.register(cookie);
  await app.register(cors, {
    origin: config.webOrigins,
    credentials: true,
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
  });
  await app.register(rateLimit, { global: false });

  app.get("/health", async () => ({ ok: true }));

  await registerAuthRoutes(app);
  await registerInteractionRoutes(app);
  await registerProfileRoutes(app);

  app.setErrorHandler((error, request, reply) => {
    if (isHttpError(error)) {
      return reply.status(error.status).send({ error: error.message });
    }

    if (error instanceof ZodError) {
      return reply.status(400).send({ error: "Invalid request." });
    }

    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode && statusCode < 500) {
      return reply.status(statusCode).send({ error: (error as Error).message });
    }

    request.log.error({ err: error }, "unhandled request error");
    return reply.status(500).send({ error: "Something went wrong." });
  });

  return app;
}
