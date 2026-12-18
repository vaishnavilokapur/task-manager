# Architecture & Implementation Notes — AI-Powered Task & Productivity Management System

## 1. Project Overview

**TaskFlow AI** is a full-stack MERN task and productivity management system built to help individual users organize work, track deadlines and priorities, monitor completion metrics, and break large or ambiguous tasks into actionable steps using integrated AI assistance.

---

## 2. Technology Stack

- **Frontend (`frontend/`)**: React 19 (Vite 6), React Router 7, Axios, Lucide React icons, custom responsive CSS.
- **Backend (`backend/`)**: Node.js, Express 5, Mongoose 9, Zod 4 (request validation), `jsonwebtoken`, `bcrypt`, `helmet`, `cors`, `express-rate-limit`, `cookie-parser`, `morgan`, `dotenv`.
- **Database**: MongoDB (with compound indexes and TTL index support via Mongoose).
- **Authentication**: JWT (`HS256`) delivered via `Authorization: Bearer <token>` and `httpOnly` cookie, paired with server-side token revocation on logout.
- **AI Integration**: Backend-isolated dual-mode AI service supporting an OpenAI-compatible external Chat Completions REST API (`externalAi.provider.js`) and a deterministic, rule-based Mock AI fallback (`mockAi.provider.js`).

---

## 3. Application Architecture

### Client–Server–Database Flow
1. The **React SPA** (`frontend/`) manages client-side routing (`PublicOnlyRoute`, `ProtectedRoute`), auth state (`AuthContext`), and notifications (`ToastContext`).
2. Service modules in `frontend/src/services/` communicate with the Express API over HTTP/JSON via a centralized `axiosClient` that attaches the JWT Bearer token and intercepts `401` responses. In local development, Vite proxies `/api/*` requests to `http://localhost:5000`.
3. The **Express API** (`backend/`) processes requests through `helmet`, `cors` (allowlist), `express.json({ limit: '100kb' })`, route-level rate limiters, Zod schema validation (`validate.middleware.js`), and JWT authentication (`auth.middleware.js`) before executing controllers and Mongoose queries against MongoDB.

### Repository Structure
- `frontend/src/`: `components/` (`common/`, `tasks/`), `pages/` (`LoginPage`, `RegisterPage`, `DashboardPage`, `TasksPage`, `AiAssistantPage`), `layouts/` (`AppLayout`, `ProtectedRoute`), `services/`, `context/`, `hooks/`, `utils/`, `styles/`, `tests/`, plus `public/`.
- `backend/`: `config/` (`env.js`, `db.js`), `models/` (`User`, `Task`, `RevokedToken`), `validators/`, `middleware/`, `controllers/`, `services/ai/`, `routes/`, `utils/`, `tests/`, `app.js`, and `server.js`.
- Root documentation & templates: `README.md`, `ARCHITECTURE_NOTES.md`, `TEST_CASES.md`, `TEST_OUTPUT.md`, `.env.example`, `.gitignore`, and `screenshots/`.

### REST API Architecture
- `/api/health` — Public database and server readiness check.
- `/api/auth` — `POST /register`, `POST /login`, `GET /me` (protected), `POST /logout` (protected).
- `/api/tasks` — Protected CRUD (`POST /`, `GET /`, `GET /:id`, `PUT /:id`, `PATCH /:id`, `DELETE /:id`) with query search, filtering, sorting, and pagination.
- `/api/dashboard/stats` — Protected MongoDB `$facet` aggregation for summary metrics, priority/category breakdowns, recent tasks, and upcoming deadlines.
- `/api/ai` — Protected, rate-limited endpoints: `POST /generate-description`, `POST /breakdown-task`, and `GET /suggestions`.

---

## 4. Database Design

- **`User` (`users` collection)**: Stores `name`, unique lowercase `email`, `password` (`select: false`, `bcrypt`-hashed), and `createdAt`/`updatedAt` timestamps. `toJSON` removes `password` and `__v`.
- **`Task` (`tasks` collection)**: Stores `user` (`ObjectId` referencing `User`, indexed), `title`, `description`, `category`, `priority` (`Low` | `Medium` | `High`), `status` (`Pending` | `In Progress` | `Completed`), `deadline`, embedded `subtasks` (`title`, `completed`, `isAiGenerated`), and timestamps. Compound indexes on `{ user, status, priority }`, `{ user, category }`, `{ user, deadline }`, and `{ user, createdAt }` support fast per-user queries.
- **`RevokedToken` (`revokedtokens` collection)**: Stores revoked JWT `jti` values with a MongoDB TTL index (`expireAfterSeconds: 0`) on `expiresAt` so logged-out tokens are rejected until natural expiry and automatically purged.
- **Relationships**: One-to-Many (`User` -> `Task` via `Task.user`) and Embedded One-to-Many (`Task` -> `subtasks[]`).

---

## 5. Authentication and Security

- **Password Hashing**: `User.js` hashes passwords in a Mongoose `pre('save')` hook using `bcrypt` (10 salt rounds) and compares hashes via `comparePassword()`.
- **JWT & Protected Routes**: `jwt.js` signs tokens with a unique `jti` (`crypto.randomUUID()`). `auth.middleware.js` extracts the token from the `Authorization` header or `token` cookie, verifies signature and expiration, checks `RevokedToken` to block logged-out tokens, and loads `req.user`.
- **User-Specific Data Protection**: Every task query, update, and deletion filters by `{ _id: id, user: req.user._id }`, preventing users from viewing or modifying another user's tasks.
- **Input Validation & Hardening**: Strict Zod schemas reject invalid types, disallowed enums, malformed ObjectIds, and NoSQL operator objects (such as `$ne` or `$gt`) with `400` responses. Express applies `helmet()`, `trust proxy` for rate limiting, explicit `CLIENT_URL` CORS allowlisting, `100kb` JSON body limits, and rate limits on `/api/auth` and `/api/ai`.
- **Credential Protection**: All secrets (`MONGODB_URI`, `JWT_SECRET`, `AI_API_KEY`) live only in backend environment variables; `.env*` files are excluded via `.gitignore`.

---

## 6. Main Features

- **Task CRUD Operations**: Create, view (Cards and Table views with two-step delete confirmation), edit, delete, inline status switching, and interactive subtask checkboxes.
- **Search, Filtering & Sorting**: 300ms debounced keyword search, category/priority/status/overdue/date-range filters, pagination, and logical sorting (weighted `High > Medium > Low` priority and nulls-last deadline sorting).
- **Dashboard Statistics**: Real-time summary KPIs (Total, Completed, In Progress, Pending, Overdue), completion percentage bar, priority distribution, and recent tasks.
- **AI Task Description Generation**: Generates structured objective, approach, execution notes, and checklist items from a task title in both the task modal and AI Assistant page; users can edit before saving.
- **AI Task Breakdown & Dashboard Suggestions**: Splits tasks into 4–6 actionable steps saved as `subtasks`, and ranks open tasks by overdue status, priority, and deadline proximity (`recommendedTasks`) on the Dashboard.

---

## 7. Key Design Decisions

- **Express MVC + Zod Validation Layer**: Separating routes, validators, controllers, services, and models keeps business logic testable and prevents invalid data from reaching Mongoose. Because Express 5 makes `req.query` read-only, `validate.middleware.js` stores parsed inputs on `req.validated`.
- **Modular React Architecture**: API calls are isolated in `frontend/src/services/`, shared layout/route guards live in `frontend/src/layouts/`, and reusable UI pieces (`TaskCard`, `TaskFilters`, `TaskModal`, `Badges`, `EmptyState`, `Spinner`) minimize duplication across pages.
- **Zero-Config Evaluation via Dual-Mode AI**: Routing AI through `ai.service.js` ensures all API keys remain backend-only while allowing the application to run seamlessly without paid external keys.

---

## 8. Technical Trade-offs

- **External AI API vs. Mock AI Service**: When `AI_API_KEY` is provided in `backend/.env` (and `AI_PROVIDER !== 'mock'`), `externalAi.provider.js` calls an OpenAI-compatible `/chat/completions` endpoint with an 8-second timeout and `429` handling. When no key is configured—or when the external API fails or hits rate limits—`ai.service.js` falls back to `mockAi.provider.js`, a deterministic, rule-based engine. Every response returns `{ provider, isMock, providerLabel, fallbackUsed }` and the UI explicitly labels Mock AI outputs so mock behavior is never misrepresented as a live LLM.
- **JWT + MongoDB Token Revocation vs. Pure Stateless JWT**: Storing revoked `jti` entries adds one indexed DB lookup per protected request, which is a deliberate trade-off to make `/api/auth/logout` genuinely invalidate active tokens.
- **Embedded Subtasks**: Embedding `subtasks` on `Task` avoids cross-collection joins and loads checklists atomically, with a 20-step cap to keep document size bounded.
- **Custom CSS over UI Frameworks**: Avoids extra dependency overhead while delivering responsive desktop, tablet, and mobile layouts (`1120px`, `960px`, `640px` breakpoints) in a compact bundle.

---

## 9. Testing

- **Backend Automated Tests (`backend/tests/api.test.js`)**: Executed `npm test` (`node --test` + `supertest` + `mongodb-memory-server` running `mongod` v8.3.16). **16 / 16 tests passed across 7 suites**, covering health/404/malformed JSON, registration/login/bcrypt/logout revocation, task CRUD, cross-user isolation, search/filtering/sorting, dashboard stats, Mock/External/`429`-fallback AI paths, CORS allowlisting, Helmet headers, tampered JWTs, invalid ObjectIds, and NoSQL operator injection payloads.
- **Frontend Automated Tests (`frontend/src/tests/app.test.jsx`)**: Executed `npm test` (Vitest + React Testing Library in JSDOM with mocked service modules). **7 / 7 tests passed**, verifying protected route redirects, Login/Registration validation and server error handling, Dashboard KPIs/loading/error states, Task creation/editing/deletion/search/filtering with inline AI tools, AI Assistant studio, and mobile drawer toggling.
- **Production Build & Live Stack Verification**: Executed `npm run build` (`vite build` succeeded cleanly) and an earlier live integration script against running Vite (`:5173`) + Express (`:5000`) + `mongodb-memory-server` verifying all 14 functional API workflows.
- **Verification Scope Note**: Live Google Chrome visual inspection via Chrome DevTools MCP could not run because Chrome remote debugging (`DevToolsActivePort`) was unavailable on the host, and no live external LLM key was configured so the external AI path was verified via mocked `fetch`.

---

## 10. GitHub and Documentation

- Organized into clean `frontend/` and `backend/` directories with root `README.md`, `ARCHITECTURE_NOTES.md`, `TEST_CASES.md`, `TEST_OUTPUT.md`, `screenshots/`, `.gitignore` files, and `.env.example` templates (containing variable names only, zero secrets).
- Committed on `main` using logical Conventional Commits (`chore`, `feat(server)`, `feat(ai)`, `feat(client)`, `test`, `docs`) with review fixes staged/verified locally prior to final commit and push.

