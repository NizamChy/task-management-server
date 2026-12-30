import cors from "cors";
import express from "express";
import { ALLOWED_ORIGINS } from "./config/env";
import type { Collections } from "./db/collections";
import type { VerifyToken } from "./lib/auth";
import { requireUser } from "./middleware/auth";
import { errorHandler, notFound } from "./middleware/errors";
import { rateLimiter } from "./middleware/rateLimit";
import { healthRoutes } from "./modules/health/health.routes";
import { tasksRoutes } from "./modules/tasks/tasks.routes";
import { tasksService } from "./modules/tasks/tasks.service";

export interface Dependencies extends Collections {
  ping: () => Promise<unknown>;
  verifyToken: VerifyToken;
}

export function createApp(deps: Dependencies) {
  const app = express();
  app.use(cors({ origin: ALLOWED_ORIGINS }));
  app.use(express.json({ limit: "100kb" }));

  app.use(healthRoutes(deps.ping));
  app.use(
    "/tasks",
    tasksRoutes(tasksService(deps.tasks), requireUser(deps.verifyToken), rateLimiter(deps.limits)),
  );

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
