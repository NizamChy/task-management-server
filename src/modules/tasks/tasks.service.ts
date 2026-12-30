import type { Filter, WithId } from "mongodb";
import type { Collections } from "../../db/collections";
import type { Status, TaskDoc } from "../../db/types";
import { HttpError, toId } from "../../lib/http";
import type { SignedInUser } from "../../middleware/auth";
import type { TaskInput } from "./tasks.schema";

const publicTask = (doc: WithId<TaskDoc>) => ({
  _id: String(doc._id),
  title: doc.title,
  description: doc.description,
  deadline: doc.deadline ?? "",
  priority: doc.priority,
  status: doc.status ?? "todo",
});

const fromFirstVersion = (user: SignedInUser): Filter<TaskDoc> => ({
  uid: { $exists: false },
  userEmail: user.email,
});

// Anyone can register any address, so old tasks are given only to a verified email.
const ownedBy = (user: SignedInUser): Filter<TaskDoc> =>
  user.emailVerified ? { $or: [{ uid: user.uid }, fromFirstVersion(user)] } : { uid: user.uid };

export function tasksService(tasks: Collections["tasks"]) {
  // Someone else's task looks the same as a missing one.
  const change = async (id: string, user: SignedInUser, fields: Partial<TaskDoc>) => {
    const query = { _id: toId(id), ...ownedBy(user) };
    const { matchedCount } = await tasks.updateOne(query, { $set: { ...fields, uid: user.uid } });
    if (!matchedCount) throw new HttpError(404, "Task not found");
    return publicTask((await tasks.findOne({ _id: query._id }))!);
  };

  return {
    list: async (user: SignedInUser) => ({
      tasks: (await tasks.find(ownedBy(user)).sort({ _id: -1 }).toArray()).map(publicTask),
      // Tells the site to ask for verification only when it would reveal something.
      hasUnclaimed: !user.emailVerified && (await tasks.countDocuments(fromFirstVersion(user))) > 0,
    }),

    create: async (input: TaskInput, user: SignedInUser) => {
      const doc: TaskDoc = {
        ...input,
        status: input.status ?? "todo",
        uid: user.uid,
        userEmail: user.email,
        timestamp: new Date(),
      };
      const { insertedId } = await tasks.insertOne(doc);
      return publicTask({ ...doc, _id: insertedId });
    },

    update: (id: string, { status, ...input }: TaskInput, user: SignedInUser) =>
      change(id, user, { ...input, ...(status && { status }) }),

    setStatus: (id: string, status: Status, user: SignedInUser) => change(id, user, { status }),

    remove: async (id: string, user: SignedInUser) => {
      const { deletedCount } = await tasks.deleteOne({ _id: toId(id), ...ownedBy(user) });
      if (!deletedCount) throw new HttpError(404, "Task not found");
    },
  };
}

export type TasksService = ReturnType<typeof tasksService>;
