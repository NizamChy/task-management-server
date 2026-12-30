# Task Management API

[![CI](https://github.com/NizamChy/task-management-server/actions/workflows/ci.yml/badge.svg)](https://github.com/NizamChy/task-management-server/actions/workflows/ci.yml)

REST API for [Task Management](https://task-in.web.app), a personal task board with three columns: to-do, ongoing and completed.

**[Live site](https://task-in.web.app)** · **[Client repository](https://github.com/NizamChy/task-management-client)**

## Features

- **Verified sign-in:** Firebase ID tokens are checked on the server for every task request.
- **Private tasks:** users can read and change only their own tasks.
- **Older tasks kept:** tasks from the first version belong to whoever has verified the email they were saved under.
- **Input validation:** Zod checks every request body.
- **Rate limiting:** write requests are limited per user, counted in MongoDB.
- **Restricted origins:** browsers may call the API only from the site itself and local development.

Built with Node.js 22, TypeScript, Express 5, MongoDB, `jose` and Zod. Hosted on Vercel.

## Getting started

```bash
git clone https://github.com/NizamChy/task-management-server.git
cd task-management-server
npm install
cp .env.example .env
npm run dev
```

Fill in `.env` before starting. The API runs at `http://localhost:5000`.

| Variable              | Required                 | Description                                  |
| --------------------- | ------------------------ | -------------------------------------------- |
| `MONGODB_URI`         | Yes                      | MongoDB connection string                    |
| `DB_USER`, `DB_PASS`  | Instead of `MONGODB_URI` | Login for the project's original cluster     |
| `DB_NAME`             | No                       | Database name, `taskManagementDB` by default |
| `FIREBASE_PROJECT_ID` | No                       | Firebase project of the sign-in tokens       |
| `PORT`                | No                       | Local port, `5000` by default                |

## API reference

Task requests need a Firebase ID token in the header: `Authorization: Bearer <token>`.

| Method   | Path                | Description                                                         |
| -------- | ------------------- | ------------------------------------------------------------------- |
| `GET`    | `/tasks`            | List your tasks, and tell whether older ones await a verified email |
| `POST`   | `/tasks`            | Add a task                                                          |
| `PUT`    | `/tasks/:id`        | Update the title, description, deadline and priority                |
| `PATCH`  | `/tasks/:id/status` | Set the status to `todo`, `ongoing` or `completed`                  |
| `DELETE` | `/tasks/:id`        | Delete a task                                                       |
| `GET`    | `/health`           | Check the API and its database, no sign-in needed                   |

## Checks

`npm test`, `npm run lint`, `npm run typecheck` and `npm run format:check` also run on every pull request.
