# Test Cases — AI-Powered Task & Productivity Management System

## 1. Backend API & Security Test Cases (`backend/tests/api.test.js`)

| ID | Category | Test Case | Expected Result |
|---|---|---|---|
| BE-01 | Health & Errors | `GET /api/health` | Returns `200`, `success: true`, `status: 'ok'`, `database: 'connected'` |
| BE-02 | Health & Errors | Request unknown route (`GET /api/unknown-route`) | Returns `404` with `ROUTE_NOT_FOUND` |
| BE-03 | Health & Errors | Send malformed JSON payload | Returns `400` with `INVALID_JSON` |
| BE-04 | Auth | Register new user with valid data (`POST /api/auth/register`) | Returns `201`, JWT `token`, `user` without `password`, and `bcrypt` hash stored in MongoDB |
| BE-05 | Auth | Register duplicate email | Returns `409` with `EMAIL_IN_USE` |
| BE-06 | Auth | Register with invalid name/email/short password | Returns `400` with `VALIDATION_ERROR` and field-level `details` |
| BE-07 | Auth | Login with valid vs. invalid credentials (`POST /api/auth/login`) | Valid returns `200` + JWT; wrong password returns `401` |
| BE-08 | Auth | Protected `GET /api/auth/me` with/without JWT | Without token returns `401`; with valid Bearer or Cookie JWT returns `200` without `password` |
| BE-09 | Auth | Logout (`POST /api/auth/logout`) | Revokes token `jti` in `RevokedToken`; subsequent `GET /api/auth/me` returns `401` (`TOKEN_REVOKED`) |
| BE-10 | Tasks & Isolation | Unauthenticated `GET /api/tasks` | Returns `401` (`AUTH_REQUIRED`) |
| BE-11 | Tasks & Validation | Create task with invalid `priority`/`status` enums | Returns `400` (`VALIDATION_ERROR`) |
| BE-12 | Tasks CRUD | Create (`POST`), retrieve (`GET`), update (`PATCH`/`PUT`), delete (`DELETE`) own task | Returns `201` on create, `200` on read/update/delete, `404` after deletion |
| BE-13 | User Protection | User B attempts `GET`, `PATCH`, `DELETE`, or listing of User A's task | User B list is empty; direct ID access returns `404` |
| BE-14 | Validation | Empty update payload or invalid `deadline` date | Returns `400` (`VALIDATION_ERROR`) |
| BE-15 | Querying & Stats | Search, filter (`status`, `priority`, `category`, `overdue`, `dueFrom`/`dueTo`), logical sorting (`priority`, `deadline`, `title`), pagination, and `GET /api/dashboard/stats` | Accurate filtered subsets, `High > Medium > Low` sort, nulls-last deadline sort, and aggregated summary counts |
| BE-16 | AI Integration | `POST /api/ai/generate-description`, `POST /api/ai/breakdown-task`, `GET /api/ai/suggestions`, and saving/toggling `subtasks` | Returns deterministic Mock AI outputs (`isMock: true`), persists subtasks, and ranks `recommendedTasks` by priority/deadline |
| BE-17 | AI Auth & Validation | Unauthenticated AI request & short title input | Returns `401` without JWT and `400` (`VALIDATION_ERROR`) for invalid payload |
| BE-18 | AI External + Fallback | External API key configured -> external call; simulated HTTP `429` -> fallback to Mock AI | External returns `provider: 'external', isMock: false`; `429` falls back cleanly with `fallbackUsed: true, isMock: true` |
| BE-19 | Security (CORS/Headers) | Allowed origin (`http://localhost:5173`) vs. untrusted origin | Allowed origin receives CORS header + Helmet `x-content-type-options: nosniff` (no `x-powered-by`); untrusted origin receives no CORS header |
| BE-20 | Security (JWT/Injection/ID) | Tampered JWT, NoSQL operator payloads (`$ne`, `$gt`), invalid ObjectId on `GET`/`PATCH`/`DELETE` | Tampered JWT returns `401` (`INVALID_TOKEN`); operator injection & invalid IDs return `400` |

---

## 2. Frontend Test Cases (`frontend/src/tests/app.test.jsx`)

| ID | Area | Test Case | Expected Result |
|---|---|---|---|
| FE-01 | Protected Routes | Visit `/dashboard` unauthenticated | Redirects to `/login` |
| FE-02 | Login Form | Submit empty form, then wrong credentials, then valid credentials | Shows field validation errors, then server error alert, then navigates to `/dashboard` |
| FE-03 | Registration Form | Submit short password & mismatched confirmation, then valid registration | Shows validation messages (`at least 8 characters`, `Passwords do not match`), then registers and opens `/dashboard` |
| FE-04 | Dashboard | Render stats, completion %, recent tasks, AI suggestions, loading & error alert | Displays `50%`, `Mock AI (Rule-based Engine)`, suggestion cards, loading indicator, and API error alert on rejection |
| FE-05 | Tasks & Responsive Nav | Toggle mobile sidebar drawer, create task with AI description & AI steps, edit task, search/filter, delete task | Drawer toggles `.sidebar-open`; modal calls `aiApi.generateDescription` & `aiApi.breakdownTask` and saves; search/filter query `tasksApi.list`; 2-step delete calls `tasksApi.remove` |
| FE-06 | AI Assistant Page | Generate full plan, display AI error alert on rate limit/failure, save generated plan as task | Displays error alert on failure; populates editable description & steps on success; saves via `tasksApi.create` |

---

## 3. Live Full-Stack Integration & Security Checks

| ID | Check | Scope | Expected Result |
|---|---|---|---|
| INT-01 | Live Vite + Express + MongoDB | Run all 14 user workflows through `http://localhost:5173/api` -> `http://localhost:5000` | All 14 workflows pass end-to-end (registration, login, logout revocation, CRUD, search/filter/sort, dashboard stats, AI endpoints, user isolation) |
| SEC-01 | Secret Hygiene | Scan `frontend/src/` and `.gitignore` | Zero secrets/API keys in frontend code; `.env*` ignored in `.gitignore` |
| BLD-01 | Production Build | Run `vite build` in `frontend/` | Clean production bundle with zero build errors |

