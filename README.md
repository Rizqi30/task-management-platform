# Task Management Platform

Full-stack Task Management Platform built with **Next.js (App Router)**, **NestJS**, **PostgreSQL (Prisma ORM)**, and **MongoDB (Mongoose)**.

## 1. Project Overview

A role-aware task management platform featuring relational task/comment persistence in PostgreSQL, cookie-based JWT authentication with RBAC and ownership enforcement, Swagger API documentation, and dual-source (backend business + frontend interaction) event tracking stored in MongoDB.

## 2. Features

- **Authentication**: User registration, login, current-user check (`/auth/me`), and logout via `HttpOnly` JWT cookies with `bcrypt` password hashing and origin/fetch-site CSRF mitigation.
- **Role-Based Access Control (RBAC) & Ownership**:
  - `USER`: Create tasks, view/edit/delete own tasks, and read/create comments on accessible tasks.
  - `ADMIN`: View/manage all tasks and comments, list users (`/auth/users`), and inspect MongoDB event logs (`/events` and UI `/events`).
- **Task Management**: Full CRUD (`POST`, `GET`, `PATCH`, `DELETE`), offset pagination (`max limit = 50`), title/description search, status/priority filtering, and allowlist sorting.
- **Comment Management**: Create and list comments per task (`POST/GET /tasks/:taskId/comments`) with pagination (`max limit = 50`), content search, author (`userId`) filtering, and allowlist sorting.
- **Event Tracking (MongoDB)**:
  - Backend business events (`user.registered`, `user.login`, `task.created`, `task.updated`, `task.deleted`, `comment.created`) recorded only after business mutations succeed (`source: BACKEND`).
  - Frontend interaction events (`page.viewed`, `task.viewed`, `task.searched`, `task.filtered`) validated at `POST /events` with `source: FRONTEND` forced server-side and `userId` derived from JWT context.

## 3. Tech Stack

- **Frontend**: Next.js (App Router), React, TypeScript, Tailwind CSS, Jest, React Testing Library
- **Backend**: NestJS, TypeScript, REST API, Passport JWT, `bcrypt`, `class-validator`, Swagger (`@nestjs/swagger`), Jest, Supertest
- **Databases**: PostgreSQL + Prisma ORM (`users`, `tasks`, `comments`), MongoDB + Mongoose (`events`)

## 4. Architecture Overview

- **Backend (`http://localhost:3001`)** exposes REST endpoints, enforces DTO validation (`whitelist: true`, `forbidNonWhitelisted: true`), issues/verifies JWT in `HttpOnly` cookies, enforces `RolesGuard` + service-level ownership checks, writes transactional state to PostgreSQL, and logs events to MongoDB.
- **Frontend (`http://localhost:3000`)** uses `fetch` with `credentials: 'include'`, verifies sessions via `GET /auth/me` (never storing JWT in `localStorage`), protects private routes, and emits debounced/deduplicated interaction events to `POST /events`.

## 5. Folder Structure

```text
task-management-platform/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── auth/          # Register, login, JWT cookie strategy, RolesGuard, ownership utils
│   │   ├── comments/      # Task comments API + query/filter/search/sort
│   │   ├── events/        # MongoDB Mongoose schema, ingestion & admin audit endpoint
│   │   ├── prisma/        # Global PrismaService
│   │   ├── tasks/         # Task CRUD + query/filter/search/sort
│   │   ├── app.module.ts
│   │   └── main.ts        # CORS, cookie-parser, CSRF origin check, ValidationPipe, Swagger
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── __tests__/     # Jest + React Testing Library suites
│   │   ├── app/           # login, register, dashboard, tasks, tasks/[id], events
│   │   ├── components/    # ProtectedRoute, Navbar, TaskFormModal, TaskCommentsSection, etc.
│   │   ├── context/       # AuthContext
│   │   ├── hooks/         # usePageViewTracking
│   │   ├── lib/           # apiFetch & typed API modules
│   │   └── types/         # TypeScript domain contracts
│   └── .env.example
├── docs/
│   └── seed-credentials.md
├── .gitignore
└── README.md
```

## 6. Database Architecture & Design Decisions

### Why PostgreSQL for Core Domain Data?
`users`, `tasks`, and `comments` have strict relational structure requiring foreign keys (`createdBy`, `taskId`, `userId`), referential integrity (`onDelete: Cascade` on task comments, `Restrict` on user deletion), unique constraints (`users.email`), and typed enums (`Role`, `TaskStatus`, `TaskPriority`).

Indexes are aligned to query patterns:
- `users(email)` unique index for auth lookup.
- `tasks(createdBy)`, `tasks(status, priority, createdAt)`, `tasks(priority, createdAt)` for scoped filtering and sorting.
- `comments(taskId, createdAt)` and `comments(userId)` for task comment threads and author filtering.

### Why MongoDB for Event Tracking?
Website and business events have variable `properties` and `metadata` payloads across event types and follow an append-only audit pattern. Storing them as documents in MongoDB (`events` collection) avoids rigid schema migrations whenever new event attributes are introduced.

MongoDB documents connect logically to PostgreSQL entities via `userId` (UUID string from authenticated JWT context) and contextual keys inside `properties` (such as `taskId`, `commentId`) and `metadata` (such as `userAgent`), without cross-database foreign keys. Indexes on `{ eventName: 1, createdAt: -1 }`, `{ userId: 1, createdAt: -1 }`, and `{ createdAt: -1 }` support admin event queries.

## 7. Database Setup (PostgreSQL & MongoDB)

1. Ensure PostgreSQL (port `5432`) and MongoDB (port `27017`) are running locally.
2. Create the PostgreSQL database (for example `task_management`):
   ```sql
   CREATE DATABASE task_management;
   ```
3. MongoDB database (`task_management_events`) and collection (`events`) are created automatically on first write.

## 8. Environment Variables

### Backend (`backend/.env` from `backend/.env.example`)
- `NODE_ENV` — `development` or `production`
- `PORT` — Backend HTTP port (default `3001`)
- `CORS_ORIGIN` — Allowed frontend origin (default `http://localhost:3000`)
- `DATABASE_URL` — PostgreSQL connection string
- `MONGODB_URI` — MongoDB connection string
- `JWT_SECRET` — Secret used to sign/verify JWTs
- `JWT_EXPIRES_IN` — Token & cookie expiration (e.g. `1d`)

### Frontend (`frontend/.env.local` from `frontend/.env.example`)
- `NEXT_PUBLIC_API_URL` — Backend base URL (default `http://localhost:3001`)

## 9. Installation, Migration, Seed & Running

### Install Dependencies
```powershell
cd backend
npm install

cd ..\frontend
npm install
```

### Run Prisma Migrations & Seed Data
```powershell
cd backend
npx prisma migrate dev
npx prisma db seed
```
The seed script is idempotent (`upsert`) and creates 1 `ADMIN`, 2 `USER` accounts, 5 sample tasks, and 4 sample comments.

### Run Backend & Frontend
Terminal 1 (Backend on `http://localhost:3001`):
```powershell
cd backend
npm run start:dev
```
Terminal 2 (Frontend on `http://localhost:3000`):
```powershell
cd frontend
npm run dev
```

## 10. Swagger API Documentation

Open **`http://localhost:3001/api/docs`** while the backend is running. Authenticated endpoints use the `access_token` HttpOnly cookie (call `POST /auth/login` first in Swagger UI or the browser).

## 11. Sample Accounts

See `docs/seed-credentials.md` (development/assessment only):
- **ADMIN**: `admin@taskplatform.local` / `Admin123!`
- **USER**: `alice@taskplatform.local` / `User123!`
- **USER**: `bob@taskplatform.local` / `User123!`

## 12. Testing Instructions

### Backend (Jest + Supertest)
```powershell
cd backend
npm test
npm run lint
npm run build
```

### Frontend (Jest + React Testing Library)
```powershell
cd frontend
npm test
npm run lint
npm run build
```

## 13. Event Tracking Verification

1. Sign in via `http://localhost:3000/login` as a `USER`, browse `/dashboard` and `/tasks`, search/filter tasks, open a task detail page, create/update/delete a task, and post a comment.
2. Sign in as `ADMIN` (`admin@taskplatform.local`) and open **`http://localhost:3000/events`** (or `GET /events` in Swagger) to verify `BACKEND` vs `FRONTEND` `source`, `userId`, sanitized `properties`, and timestamps.
3. Optionally inspect MongoDB directly:
   ```powershell
   mongosh "mongodb://localhost:27017/task_management_events" --eval "db.events.find().sort({ createdAt: -1 }).limit(10).pretty()"
   ```

## 14. Design Decisions, Trade-offs & Known Limitations

- **Two Databases Without Distributed 2PC**: PostgreSQL and MongoDB do not share distributed transactions. Backend business events are written *after* Prisma succeeds and wrapped in `try/catch` so temporary telemetry errors do not roll back or fail committed user actions.
- **HttpOnly Cookie + Origin/Sec-Fetch-Site CSRF Check**: Keeps JWT inaccessible to `document.cookie` while remaining lightweight across `localhost:3000` and `localhost:3001` (`SameSite=Lax`). If frontend and backend are later deployed on completely separate top-level domains (`SameSite=None`), a double-submit CSRF token should be added.
- **Optional Comment Edit/Delete Not Implemented**: `PATCH /comments/:id` and `DELETE /comments/:id` were intentionally left out to keep scope focused on core requirements (create, list, pagination, content search, author filter, sorting). Neither backend nor UI fakes these actions.
- **Search via Case-Insensitive `contains`**: Uses PostgreSQL `ILIKE` via Prisma for simplicity on small-to-medium datasets; large-scale workloads would benefit from PostgreSQL `pg_trgm` or full-text search indexes.
- **No Caching or Real-time Subscriptions**: Redis/WebSockets were intentionally omitted to avoid overengineering within the assessment scope.