import type { ObjectId } from "mongodb";

export const STATUSES = ["todo", "ongoing", "completed"] as const;
export type Status = (typeof STATUSES)[number];

export const PRIORITIES = ["low", "moderate", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface TaskDoc {
  _id?: ObjectId;
  title: string;
  description: string;
  // Wall-clock time without a zone, like 2026-01-31T18:30. Some early tasks have none.
  deadline?: string;
  priority: Priority;
  status?: Status;
  // Tasks from the first version have no uid and belong to whoever proves the email.
  uid?: string;
  userEmail: string;
  // Saved as text by the first version.
  timestamp: Date | string;
}

export interface LimitDoc {
  _id: string;
  count: number;
  expiresAt: Date;
}
