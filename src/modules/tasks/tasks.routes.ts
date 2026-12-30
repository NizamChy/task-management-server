import { Router, type RequestHandler } from "express";
import { parse } from "../../lib/http";
import { currentUser } from "../../middleware/auth";
import { MINUTE, type Limit } from "../../middleware/rateLimit";
import { statusSchema, taskSchema } from "./tasks.schema";
import type { TasksService } from "./tasks.service";

export function tasksRoutes(tasks: TasksService, auth: RequestHandler, limit: Limit) {
  const router = Router();
  const write = [auth, limit("tasks", 60, MINUTE)];

  router.get("/", auth, async (req, res) => {
    res.send(await tasks.list(currentUser(req)));
  });
  router.post("/", ...write, async (req, res) => {
    res.status(201).send(await tasks.create(parse(taskSchema, req.body), currentUser(req)));
  });
  router.put("/:id", ...write, async (req, res) => {
    res.send(await tasks.update(String(req.params.id), parse(taskSchema, req.body), currentUser(req)));
  });
  router.patch("/:id/status", ...write, async (req, res) => {
    const { status } = parse(statusSchema, req.body);
    res.send(await tasks.setStatus(String(req.params.id), status, currentUser(req)));
  });
  router.delete("/:id", ...write, async (req, res) => {
    await tasks.remove(String(req.params.id), currentUser(req));
    res.status(204).end();
  });
  return router;
}
