# TaskFlow AI — AI-Powered Task & Productivity Management System

A full-stack MERN (MongoDB, Express.js, React.js, Node.js) task and productivity management application featuring JWT authentication with token revocation, full task CRUD, search/filtering/sorting, live dashboard analytics, and dual-mode AI assistance for task descriptions, step breakdowns, and prioritized productivity suggestions.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Objectives](#objectives)
4. [Main Features](#main-features)
5. [Technology Stack](#technology-stack)
6. [Project Folder Structure](#project-folder-structure)
7. [Application Architecture](#application-architecture)
8. [Database Schema Explanation](#database-schema-explanation)
9. [API Documentation](#api-documentation)
10. [Installation & Setup Instructions](#installation--setup-instructions)
11. [MongoDB Configuration](#mongodb-configuration)
12. [Environment Variable Configuration](#environment-variable-configuration)
13. [How to Run the Application](#how-to-run-the-application)
14. [AI Integration & External APIs Used](#ai-integration--external-apis-used)
15. [Technical Decisions & Trade-offs](#technical-decisions--trade-offs)
16. [Screenshots](#screenshots)
17. [Testing Instructions](#testing-instructions)
18. [Future Improvements](#future-improvements)
19. [Organization Link](#organization-link)

---

## Project Overview

**TaskFlow AI** helps individuals organize daily work, track deadlines and completion rates, and turn vague or large goals into structured, actionable checklists. The application follows an MVC architecture on the backend (`backend/`) and a modular React SPA on the frontend (`frontend/`), communicating over a secured JSON REST API.

---

## Problem Statement

Conventional to-do apps often store flat lists of titles without helping users clarify ambiguous tasks, decompose large deliverables into smaller steps, or decide which pending item deserves attention first when deadlines overlap. At the same time, many AI-assisted prototypes expose API keys on the client or fail completely when external LLM credentials are unavailable.

---

## Objectives

- Build a secure, multi-user REST API using Node.js, Express.js, MongoDB, Mongoose, and JWT.
- Enforce strict user-level data isolation so every user can only read and modify their own tasks.
- Provide a clean, responsive React.js SaaS interface across desktop, tablet, and mobile viewports.
- Integrate practical AI assistance (description drafting, task breakdown, and priority/deadline suggestions) behind backend-only environment variables with a transparent, deterministic Mock AI fallback.
- Validate inputs, handle errors consistently, and verify behavior with automated backend and frontend test suites.

---

## Main Features

- **Authentication & Session Management**: User registration, login, `bcrypt` password hashing, JWT issuance (Bearer token + HTTP-only cookie), current user retrieval (`/api/auth/me`), and server-side token revocation on logout (`/api/auth/logout`).
- **Task Management (CRUD)**: Create, view (cards and table views), edit, inline status update (`Pending`, `In Progress`, `Completed`), priority tagging (`Low`, `Medium`, `High`), category organization, deadlines, and two-step delete confirmation.
- **Actionable Subtasks**: Add manual or AI-generated steps to any task and toggle step completion directly from task cards or the edit modal.
- **Search, Filtering & Sorting**: Debounced keyword search across title, description, and category; filters by category, priority, status, overdue state, and date range (`dueFrom`/`dueTo`); sorting by creation date, deadline (nulls last), logical priority weight (`High > Medium > Low`), status, or title; plus pagination.
- **Productivity Dashboard**: Real-time MongoDB aggregations displaying total, completed, in-progress, pending, overdue, and due-soon counts, overall completion percentage, priority distribution, and recent tasks.
- **AI Productivity Tools**:
  - **AI Description Generator**: Generates structured objectives, approaches, execution notes, and acceptance checklists from a task title.
  - **AI Task Breakdown**: Splits larger tasks into 4–6 actionable steps that save directly to the task's `subtasks` array.
  - **Dashboard AI Suggestions**: Ranks open tasks by overdue status, priority, and nearest deadline (`recommendedTasks`) and surfaces actionable productivity tips.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, React Router 7, Axios, Lucide React, Custom CSS |
| **Backend** | Node.js, Express 5, Mongoose 9, Zod 4, JSON Web Token (`jsonwebtoken`), `bcrypt`, `helmet`, `cors`, `express-rate-limit`, `cookie-parser`, `morgan`, `dotenv` |
| **Database** | MongoDB (Mongoose ODM) |
| **AI Layer** | Native `fetch` to OpenAI-compatible `/chat/completions` REST API + Rule-based Deterministic Mock AI |
| **Testing** | Node.js Test Runner (`node:test`), `supertest`, `mongodb-memory-server`, Vitest, React Testing Library, JSDOM |

---

## Project Folder Structure

```text
ai-task-productivity-system/
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── .env.example
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── components/
│       │   ├── common/                # Badges, EmptyState, Spinner
│       │   └── tasks/                 # TaskCard, TaskFilters, TaskModal
│       ├── pages/                     # Login, Register, Dashboard, Tasks, AI Assistant
│       ├── layouts/                   # AppLayout, ProtectedRoute, PublicOnlyRoute
│       ├── services/                  # Axios client & REST API wrappers
│       ├── context/                   # AuthContext, ToastContext
│       ├── hooks/                     # useDebounce
│       ├── utils/                     # taskHelpers
│       ├── styles/                    # global.css
│       ├── tests/                     # Vitest + React Testing Library suite
│       ├── App.jsx
│       └── main.jsx
│
├── backend/
│   ├── config/                        # env.js, db.js
│   ├── controllers/                   # auth, task, dashboard, ai controllers
│   ├── models/                        # User, Task (+subtasks), RevokedToken
│   ├── routes/                        # Express routes
│   ├── middleware/                    # auth, validate, error handlers
│   ├── validators/                    # Zod input schemas
│   ├── services/
│   │   └── ai/                        # ai.service, externalAi.provider, mockAi.provider
│   ├── utils/                         # ApiError, asyncHandler, jwt
│   ├── tests/                         # api.test.js (Node test runner + Supertest)
│   ├── .env.example
│   ├── .gitignore
│   ├── app.js
│   ├── package.json
│   └── server.js
│
├── screenshots/                       # Place captured UI screenshots here
├── README.md
├── .gitignore
├── TEST_CASES.md
├── TEST_OUTPUT.md
└── .env.example
```

---

## Application Architecture

```text
+-----------------------------------------------------------------------+
|                   React.js SPA (frontend/ - :5173)                    |
|  AuthContext & ProtectedRoute -> Dashboard / Tasks / AI Assistant     |
|  Axios Client (Bearer JWT + Cookie credentials + 401 interceptor)     |
+-----------------------------------+-----------------------------------+
                                    | HTTP / JSON (/api/*)
                                    v
+-----------------------------------------------------------------------+
|               Express.js MVC API (backend/ - :5000)                   |
|  Helmet + CORS Allowlist + JSON Limit (100kb) + Rate Limiters         |
|  Routes -> Zod Validate -> JWT Auth Middleware -> Controllers         |
|                                      |                                |
|          +---------------------------+---------------------------+    |
|          v                                                       v    |
|  Mongoose Models (MongoDB)                           AI Service Layer |
|  - User / Task / RevokedToken         External API <-> Mock AI Engine |
+-----------------------------------------------------------------------+
```

---

## Database Schema Explanation

### 1. `User` (`users` collection)
- `name`: `String` (required, 2–80 chars, trimmed)
- `email`: `String` (required, unique, lowercase, regex-validated)
- `password`: `String` (required, min 8 chars, `select: false`, hashed via `bcrypt` with 10 salt rounds on save)
- `createdAt`, `updatedAt`: `Date` (via Mongoose `timestamps: true`)
- `toJSON` transform strips `password` and `__v`.

### 2. `Task` (`tasks` collection)
- `user`: `ObjectId` ref `'User'` (required, indexed) — enforces ownership on all queries and mutations.
- `title`: `String` (required, 2–150 chars, trimmed)
- `description`: `String` (max 2000 chars, default `''`)
- `category`: `String` (2–50 chars, default `'General'`)
- `priority`: `String` enum `['Low', 'Medium', 'High']` (default `'Medium'`)
- `status`: `String` enum `['Pending', 'In Progress', 'Completed']` (default `'Pending'`)
- `deadline`: `Date | null` (default `null`)
- `subtasks`: Embedded array of `{ _id, title (2–200 chars), completed (Boolean), isAiGenerated (Boolean) }`
- `createdAt`, `updatedAt`: `Date` (via Mongoose `timestamps: true`)
- **Compound Indexes**: `{ user: 1, status: 1, priority: 1 }`, `{ user: 1, category: 1 }`, `{ user: 1, deadline: 1 }`, `{ user: 1, createdAt: -1 }`.

### 3. `RevokedToken` (`revokedtokens` collection)
- `jti`: `String` (required, unique, indexed)
- `user`: `ObjectId` ref `'User'`
- `expiresAt`: `Date` with MongoDB TTL index (`expireAfterSeconds: 0`) to automatically purge expired tokens.

---

## API Documentation

Base URL: `http://localhost:5000/api`  
Protected endpoints accept `Authorization: Bearer <token>` or the `token` HTTP-only cookie.

### Health
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server and MongoDB connection status (`200` connected, `503` degraded) |

### Authentication
| Method | Endpoint | Auth | Request Body / Notes |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | `{ name, email, password }` -> returns `201` with `{ user, token }` and sets `token` cookie |
| `POST` | `/api/auth/login` | Public | `{ email, password }` -> returns `200` with `{ user, token }` and sets `token` cookie |
| `GET` | `/api/auth/me` | Protected | Returns `200` with `{ user }` |
| `POST` | `/api/auth/logout` | Protected | Revokes current token `jti` in `RevokedToken` and clears cookie (`200`) |

### Tasks
| Method | Endpoint | Auth | Request Body / Query Params |
|---|---|---|---|
| `POST` | `/api/tasks` | Protected | `{ title, description?, category?, priority?, status?, deadline?, subtasks? }` (`201`) |
| `GET` | `/api/tasks` | Protected | Query: `search`, `status`, `priority`, `category`, `overdue`, `dueFrom`, `dueTo`, `sortBy` (`createdAt`, `updatedAt`, `deadline`, `priority`, `status`, `title`), `order` (`asc`, `desc`), `page`, `limit` (`200`) |
| `GET` | `/api/tasks/:id` | Protected | Returns user-owned task (`200` or `404`) |
| `PUT` / `PATCH` | `/api/tasks/:id` | Protected | Updates any subset of task fields (`200`, `400`, `404`) |
| `DELETE` | `/api/tasks/:id` | Protected | Deletes user-owned task (`200` or `404`) |

### Dashboard
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/dashboard/stats` | Protected | Returns `summary` (`totalTasks`, `pendingTasks`, `inProgressTasks`, `completedTasks`, `overdueTasks`, `dueSoonTasks`, `completionRate`), `byPriority`, `byCategory`, `recentTasks`, `upcomingDeadlines` |

### AI Endpoints
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/ai/generate-description` | Protected | Body: `{ title, category?, priority?, context? }` -> `{ description, provider, isMock, providerLabel, fallbackUsed }` |
| `POST` | `/api/ai/breakdown-task` | Protected | Body: `{ title, description?, category?, priority? }` -> `{ steps, provider, isMock, providerLabel, fallbackUsed }` |
| `GET` | `/api/ai/suggestions` | Protected | Analyzes user's tasks and returns `{ suggestions, recommendedTasks, focusTip, provider, isMock, providerLabel, fallbackUsed }` |

---

## Installation & Setup Instructions

### Prerequisites
- Node.js `v20+` (verified with `v24.20.0`) and npm (`11.19.0`)
- MongoDB (local `mongod` service, Docker container, or MongoDB Atlas cluster)

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
```
Edit `backend/.env` and provide your `MONGODB_URI` and a strong `JWT_SECRET` (at least 16 characters, 32+ recommended).

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
```
By default in development, Vite proxies `/api/*` requests to `http://localhost:5000`.

---

## MongoDB Configuration

You can use either:
- **Local MongoDB**: `MONGODB_URI=mongodb://127.0.0.1:27017/ai_task_manager`
- **MongoDB Atlas**: `MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/ai_task_manager?retryWrites=true&w=majority`

Mongoose connects via [db.js](./backend/config/db.js) and automatically creates indexes defined on `User`, `Task`, and `RevokedToken` (including the TTL index for revoked JWT cleanup).

---

## Environment Variable Configuration

A combined template is available in the root [.env.example](./.env.example), alongside service-specific templates in `backend/.env.example` and `frontend/.env.example`.

### Backend (`backend/.env.example`)
| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | Runtime environment (`development`, `production`, `test`) |
| `PORT` | No | `5000` | Express HTTP port |
| `MONGODB_URI` | Yes | — | MongoDB connection string |
| `JWT_SECRET` | Yes | — | Secret used to sign and verify JWTs (min 16 chars) |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiration duration |
| `CLIENT_URL` | No | `http://localhost:5173` | Comma-separated CORS allowlist origins |
| `AI_PROVIDER` | No | `auto` | `auto` (uses external if `AI_API_KEY` is set, else mock) or `mock` |
| `AI_API_KEY` | No | `""` | Backend-only API key for OpenAI-compatible external LLM |
| `AI_MODEL` | No | `gpt-4o-mini` | Model name sent to external AI endpoint |
| `AI_BASE_URL` | No | `https://api.openai.com/v1` | Base URL for OpenAI-compatible `/chat/completions` API |

### Frontend (`frontend/.env.example`)
| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | No | `http://localhost:5000/api` | Backend API base URL for Axios client |

---

## How to Run the Application

Open two terminals from the repository root:

**Terminal 1 — Backend API (`http://localhost:5000`)**
```bash
cd backend
npm run dev
```

**Terminal 2 — React Frontend (`http://localhost:5173`)**
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser, register an account, and start creating tasks.

---

## AI Integration & External APIs Used

All AI logic lives on the backend in `backend/services/ai/`. **No API keys are ever stored in or sent to the frontend.**

1. **External AI API (`externalAi.provider.js`)**:
   - Integrates with an OpenAI-compatible Chat Completions REST API (`POST {AI_BASE_URL}/chat/completions`, JSON response mode) when `AI_API_KEY` is configured in `backend/.env` and `AI_PROVIDER` is not `'mock'`.
   - Enforces an 8-second `AbortController` timeout and explicitly handles HTTP `429` rate limits and malformed responses.
2. **Documented Mock AI Engine (`mockAi.provider.js`)**:
   - Runs automatically when `AI_API_KEY` is empty (or as a fallback if the external API fails or returns `429`).
   - Uses deterministic keyword-based domain detection (`engineering`, `design`, `study`, `business`, `health`, `finance`, `general`) to produce structured descriptions and 4–6 actionable steps, and ranks open tasks by overdue status, priority weight, and deadline proximity.
   - Every AI response returns `{ provider, isMock, providerLabel, fallbackUsed }`, which the UI displays directly so mock outputs are never misrepresented as a live LLM.
3. **Rate Limiting**:
   - `/api/ai/*` routes are guarded by `authenticate` and `express-rate-limit` (60 requests per 15-minute window outside `test`).

---

## Technical Decisions & Trade-offs

- **JWT with MongoDB `RevokedToken` Blacklist**: Pure stateless JWTs cannot be invalidated on logout before expiration. Storing revoked `jti` identifiers in a TTL-indexed MongoDB collection keeps stateless verification fast while making `POST /api/auth/logout` genuinely revoke tokens. Trade-off: adds one lightweight indexed existence query per authenticated request.
- **Embedded `subtasks` on `Task`**: Storing actionable steps as subdocuments on `Task` ensures tasks and checklists load atomically in a single query without joins. Trade-off: capped at 20 steps per task (`task.validator.js`) to keep document size bounded.
- **Dual-Mode AI Orchestrator (`external` + `mock` fallback)**: Allows evaluators to run the complete application immediately with zero paid API keys while supporting live LLM integration simply by setting `AI_API_KEY` in `backend/.env`.
- **Zod Request Validation + Express 5**: Express 5 exposes `req.query` as a read-only getter, so `validate.middleware.js` writes parsed `params`, `query`, and `body` into `req.validated` and rejects unexpected object payloads (such as `$ne`/`$gt` NoSQL operators) with structured `400` errors.
- **Custom CSS Design System over Heavy UI Frameworks**: Provides predictable responsive layouts (`1120px`, `960px`, `640px` breakpoints) with a small production bundle (`~20.6 kB` CSS gzipped to `4.45 kB`).

---

## Screenshots

- [Login page](./screenshots/01-login.png)
- [Registration page](./screenshots/02-register.png)
- [Dashboard](./screenshots/03-dashboard.jpeg)
- [Create task modal](./screenshots/04-create-task-modal.jpeg)

---

## Testing Instructions

### Backend Integration & Security Tests (`backend/`)
Uses `node:test`, `supertest`, and `mongodb-memory-server` (no external MongoDB required to run tests):
```bash
cd backend
npm test
```
Verified output: **16 / 16 tests passing across 7 suites**.

### Frontend Unit & Integration Tests (`frontend/`)
Uses Vitest, JSDOM, and React Testing Library:
```bash
cd frontend
npm test
```
Verified output: **7 / 7 tests passing**.

### Production Frontend Build (`frontend/`)
```bash
cd frontend
npm run build
```

For detailed test cases and captured execution logs, see [TEST_CASES.md](./TEST_CASES.md) and [TEST_OUTPUT.md](./TEST_OUTPUT.md).

---

## Future Improvements

- Refresh token rotation alongside short-lived access tokens.
- Drag-and-drop Kanban view and calendar timeline view for deadlines.
- Email/push reminders for upcoming and overdue deadlines.
- Real-time multi-device sync via WebSockets.
- Automated Playwright end-to-end browser tests in CI.

---

## Organization Link

- **SyncSaS Technologies — GitHub Organization:** [https://github.com/SyncSas](https://github.com/SyncSas)
- **SyncSaS Technologies — Official Website:** [https://syncsas.com](https://syncsas.com)
