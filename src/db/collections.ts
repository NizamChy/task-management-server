import type { Collection, MongoClient } from "mongodb";
import type { LimitDoc, TaskDoc } from "./types";

export interface Collections {
  tasks: Collection<TaskDoc>;
  limits: Collection<LimitDoc>;
}

type Env = Record<string, string | undefined>;

// Where the data lives, decided by environment variables.
export function connectionUri(env: Env): string {
  if (env.MONGODB_URI) return env.MONGODB_URI;
  if (!env.DB_USER || !env.DB_PASS) throw new Error("Set MONGODB_URI, or DB_USER and DB_PASS");
  return `mongodb+srv://${encodeURIComponent(env.DB_USER)}:${encodeURIComponent(env.DB_PASS)}@cluster0.9s9fb7y.mongodb.net/?retryWrites=true&w=majority`;
}

export function collections(client: MongoClient, env: Env): Collections {
  const db = client.db(env.DB_NAME || "taskManagementDB");
  return { tasks: db.collection("task"), limits: db.collection("ratelimits") };
}
