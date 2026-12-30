import { z } from "zod";
import { PRIORITIES, STATUSES } from "../../db/types";

const status = z.enum(STATUSES, "Status must be todo, ongoing or completed");

export const taskSchema = z.object({
  title: z.string("Title is required").trim().min(1, "Title is required").max(120, "Title is too long"),
  description: z.string("Description must be text").trim().max(2000, "Description is too long").default(""),
  // What a datetime-local input gives; empty means no deadline.
  deadline: z
    .union([z.literal(""), z.iso.datetime({ local: true, offset: false })], "Deadline is not a valid date")
    .default(""),
  priority: z.enum(PRIORITIES, "Priority must be low, moderate or high"),
  // Left out when editing, so that saving the form never moves the task.
  status: status.optional(),
});

export const statusSchema = z.object({ status });

export type TaskInput = z.output<typeof taskSchema>;
