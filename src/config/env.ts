import "dotenv/config";

export const env = process.env;
export const port = env.PORT || 5000;
export const firebaseProjectId = env.FIREBASE_PROJECT_ID || "task-in";

export const ALLOWED_ORIGINS = [
  "https://task-in.web.app",
  "https://task-in.firebaseapp.com",
  "http://localhost:5173",
  "http://localhost:4173",
];
