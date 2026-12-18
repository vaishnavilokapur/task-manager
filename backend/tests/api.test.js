process.env.NODE_ENV = 'test';

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const createApp = require('../app');
const { env } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const { Task } = require('../models/Task');
const RevokedToken = require('../models/RevokedToken');

let mongoServer;
let app;

describe('AI-Powered Task & Productivity Management Backend API', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await connectDB(uri);
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Task.deleteMany({}),
      RevokedToken.deleteMany({}),
    ]);
  });

  describe('Health & Error Handling', () => {
    it('GET /api/health returns 200 and connected status', async () => {
      const res = await request(app).get('/api/health');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.status, 'ok');
      assert.equal(res.body.data.database, 'connected');
    });

    it('returns 404 for unknown routes', async () => {
      const res = await request(app).get('/api/unknown-route');
      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'ROUTE_NOT_FOUND');
    });

    it('returns 400 for malformed JSON payloads', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email": "bad"');
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'INVALID_JSON');
    });
  });

  describe('Authentication APIs', () => {
    it('registers a user, hashes password, and returns JWT without exposing password', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Vaishnavi',
        email: 'vaishnavi@example.com',
        password: 'Password123!',
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.token);
      assert.equal(res.body.data.user.email, 'vaishnavi@example.com');
      assert.equal(res.body.data.user.password, undefined);
      assert.ok(res.body.data.user.createdAt);

      const savedUser = await User.findOne({ email: 'vaishnavi@example.com' }).select('+password');
      assert.ok(savedUser);
      assert.notEqual(savedUser.password, 'Password123!');
    });

    it('rejects duplicate email registration with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Vaishnavi',
        email: 'dup@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Another User',
        email: 'dup@example.com',
        password: 'Password123!',
      });

      assert.equal(res.status, 409);
      assert.equal(res.body.error.code, 'EMAIL_IN_USE');
    });

    it('validates registration input and returns 400 with details', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'invalid-email',
        password: '123',
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(res.body.error.details));
      assert.ok(res.body.error.details.length >= 2);
    });

    it('logs in valid user and rejects wrong password', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Vaishnavi',
        email: 'login@example.com',
        password: 'Password123!',
      });

      const badRes = await request(app).post('/api/auth/login').send({
        email: 'login@example.com',
        password: 'WrongPassword!',
      });
      assert.equal(badRes.status, 401);

      const okRes = await request(app).post('/api/auth/login').send({
        email: 'login@example.com',
        password: 'Password123!',
      });
      assert.equal(okRes.status, 200);
      assert.ok(okRes.body.data.token);
      assert.equal(okRes.body.data.user.password, undefined);
    });

    it('GET /api/auth/me returns current user and rejects unauthenticated requests', async () => {
      const unauthRes = await request(app).get('/api/auth/me');
      assert.equal(unauthRes.status, 401);

      const regRes = await request(app).post('/api/auth/register').send({
        name: 'Me User',
        email: 'me@example.com',
        password: 'Password123!',
      });

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${regRes.body.data.token}`);

      assert.equal(meRes.status, 200);
      assert.equal(meRes.body.data.user.email, 'me@example.com');
      assert.equal(meRes.body.data.user.password, undefined);
    });

    it('POST /api/auth/logout revokes the token and blocks subsequent requests', async () => {
      const regRes = await request(app).post('/api/auth/register').send({
        name: 'Logout User',
        email: 'logout@example.com',
        password: 'Password123!',
      });
      const token = regRes.body.data.token;
      const setCookie = regRes.headers['set-cookie'];
      assert.ok(Array.isArray(setCookie) && setCookie.some((c) => c.startsWith('token=')));

      // Cookie-based auth works on GET /api/auth/me
      const cookieMeRes = await request(app)
        .get('/api/auth/me')
        .set('Cookie', setCookie);
      assert.equal(cookieMeRes.status, 200);

      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(logoutRes.status, 200);
      assert.equal(logoutRes.body.success, true);

      const afterLogoutRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(afterLogoutRes.status, 401);
      assert.equal(afterLogoutRes.body.error.code, 'TOKEN_REVOKED');
    });
  });

  describe('Task CRUD & User Data Protection', () => {
    async function createUserAndToken(name, email) {
      const res = await request(app).post('/api/auth/register').send({
        name,
        email,
        password: 'Password123!',
      });
      return res.body.data.token;
    }

    it('performs full CRUD on tasks with validation and user isolation', async () => {
      const tokenA = await createUserAndToken('User A', 'usera@example.com');
      const tokenB = await createUserAndToken('User B', 'userb@example.com');

      // Unauthenticated request rejected
      const unauth = await request(app).get('/api/tasks');
      assert.equal(unauth.status, 401);

      // Invalid enum rejected
      const invalidCreate = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Invalid Task',
          priority: 'Urgent',
          status: 'Done',
        });
      assert.equal(invalidCreate.status, 400);

      // Create task
      const createRes = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Build Backend APIs',
          description: 'Implement Express routes and Mongoose models',
          category: 'Work',
          priority: 'High',
          status: 'In Progress',
          deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
        });

      assert.equal(createRes.status, 201);
      const taskId = createRes.body.data.task._id;
      assert.equal(createRes.body.data.task.priority, 'High');
      assert.equal(createRes.body.data.task.status, 'In Progress');

      // User B cannot see User A's task in list or by ID or update/delete it
      const listB = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${tokenB}`);
      assert.equal(listB.status, 200);
      assert.equal(listB.body.data.tasks.length, 0);

      const getB = await request(app)
        .get(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      assert.equal(getB.status, 404);

      const patchB = await request(app)
        .patch(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ status: 'Completed' });
      assert.equal(patchB.status, 404);

      const delB = await request(app)
        .delete(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      assert.equal(delB.status, 404);

      // User A can get by ID
      const getA = await request(app)
        .get(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      assert.equal(getA.status, 200);
      assert.equal(getA.body.data.task.title, 'Build Backend APIs');

      // Invalid ObjectId returns 400
      const badId = await request(app)
        .get('/api/tasks/not-an-object-id')
        .set('Authorization', `Bearer ${tokenA}`);
      assert.equal(badId.status, 400);

      // Empty update payload returns 400
      const emptyUpdate = await request(app)
        .patch(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({});
      assert.equal(emptyUpdate.status, 400);

      // Invalid deadline rejected with 400
      const badDeadline = await request(app)
        .patch(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ deadline: 'not-a-valid-date' });
      assert.equal(badDeadline.status, 400);

      // User A can update via PATCH and PUT
      const patchA = await request(app)
        .patch(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ status: 'Completed', priority: 'Medium' });
      assert.equal(patchA.status, 200);
      assert.equal(patchA.body.data.task.status, 'Completed');
      assert.equal(patchA.body.data.task.priority, 'Medium');

      const putA = await request(app)
        .put(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ title: 'Build & Test Backend APIs' });
      assert.equal(putA.status, 200);
      assert.equal(putA.body.data.task.title, 'Build & Test Backend APIs');

      // User A can delete
      const delA = await request(app)
        .delete(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      assert.equal(delA.status, 200);

      const afterDel = await request(app)
        .get(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      assert.equal(afterDel.status, 404);
    });
  });

  describe('Search, Filtering, Sorting & Dashboard Statistics', () => {
    it('supports search, filters, logical priority/deadline sorting, and dashboard stats', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Planner',
        email: 'planner@example.com',
        password: 'Password123!',
      });
      const token = reg.body.data.token;

      const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
      const soonDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
      const laterDate = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();

      const seedTasks = [
        {
          title: 'Prepare Quarterly Report',
          description: 'Compile Q4 metrics for leadership',
          category: 'Work',
          priority: 'High',
          status: 'Pending',
          deadline: pastDate, // Overdue
        },
        {
          title: 'Gym Workout',
          description: 'Strength training session',
          category: 'Health',
          priority: 'Low',
          status: 'Completed',
          deadline: pastDate, // Completed, so NOT overdue
        },
        {
          title: 'Study System Design',
          description: 'Review caching and sharding patterns',
          category: 'Study',
          priority: 'Medium',
          status: 'In Progress',
          deadline: soonDate, // Due soon
        },
        {
          title: 'Pay Electricity Bill',
          description: 'Online utility payment',
          category: 'Personal',
          priority: 'High',
          status: 'Pending',
          deadline: laterDate,
        },
        {
          title: 'Organize Desk',
          description: 'Declutter workspace',
          category: 'Personal',
          priority: 'Low',
          status: 'Pending',
          deadline: null,
        },
      ];

      for (const item of seedTasks) {
        const res = await request(app)
          .post('/api/tasks')
          .set('Authorization', `Bearer ${token}`)
          .send(item);
        assert.equal(res.status, 201);
      }

      // Search
      const searchRes = await request(app)
        .get('/api/tasks?search=caching')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.body.data.tasks.length, 1);
      assert.equal(searchRes.body.data.tasks[0].title, 'Study System Design');

      // Filter by priority & status
      const filterRes = await request(app)
        .get('/api/tasks?priority=High&status=Pending')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(filterRes.body.data.tasks.length, 2);

      // Filter by category (case-insensitive)
      const catRes = await request(app)
        .get('/api/tasks?category=personal')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(catRes.body.data.tasks.length, 2);

      // Filter overdue
      const overdueRes = await request(app)
        .get('/api/tasks?overdue=true')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(overdueRes.body.data.tasks.length, 1);
      assert.equal(overdueRes.body.data.tasks[0].title, 'Prepare Quarterly Report');
      assert.ok(Array.isArray(overdueRes.body.data.categories));
      assert.ok(overdueRes.body.data.categories.includes('Personal'));

      // Overdue + Completed must intersect to 0 tasks
      const overdueCompletedRes = await request(app)
        .get('/api/tasks?overdue=true&status=Completed')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(overdueCompletedRes.body.data.tasks.length, 0);

      // Sort by priority desc -> High, High, Medium, Low, Low
      const prioSortRes = await request(app)
        .get('/api/tasks?sortBy=priority&order=desc')
        .set('Authorization', `Bearer ${token}`);
      const priorities = prioSortRes.body.data.tasks.map((t) => t.priority);
      assert.deepEqual(priorities, ['High', 'High', 'Medium', 'Low', 'Low']);

      // Sort by deadline asc -> tasks with deadlines first, null last
      const deadlineSortRes = await request(app)
        .get('/api/tasks?sortBy=deadline&order=asc')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(deadlineSortRes.body.data.tasks[4].deadline, null);

      // Pagination
      const pageRes = await request(app)
        .get('/api/tasks?page=2&limit=2')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(pageRes.body.data.tasks.length, 2);
      assert.equal(pageRes.body.data.pagination.total, 5);
      assert.equal(pageRes.body.data.pagination.totalPages, 3);

      // Date range filter (dueFrom/dueTo) & title ascending sort
      const rangeRes = await request(app)
        .get(
          `/api/tasks?dueFrom=${encodeURIComponent(new Date().toISOString())}&dueTo=${encodeURIComponent(laterDate)}&sortBy=title&order=asc`
        )
        .set('Authorization', `Bearer ${token}`);
      assert.equal(rangeRes.status, 200);
      assert.deepEqual(
        rangeRes.body.data.tasks.map((t) => t.title),
        ['Pay Electricity Bill', 'Study System Design']
      );

      // Dashboard statistics
      const statsRes = await request(app)
        .get('/api/dashboard/stats')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(statsRes.status, 200);

      const { summary, byPriority, byCategory, recentTasks, upcomingDeadlines } = statsRes.body.data;
      assert.equal(summary.totalTasks, 5);
      assert.equal(summary.pendingTasks, 3);
      assert.equal(summary.inProgressTasks, 1);
      assert.equal(summary.completedTasks, 1);
      assert.equal(summary.overdueTasks, 1);
      assert.equal(summary.dueSoonTasks, 1);
      assert.equal(summary.completionRate, 20);
      assert.deepEqual(byPriority, { Low: 2, Medium: 1, High: 2 });
      assert.ok(byCategory.length >= 4);
      assert.equal(recentTasks.length, 5);
      assert.equal(upcomingDeadlines.length, 2); // soonDate and laterDate
    });
  });

  describe('AI Assistant Endpoints & Subtasks Persistence', () => {
    it('generates descriptions, breaks down tasks into steps, saves subtasks, and generates suggestions', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'AI Tester',
        email: 'aitester@example.com',
        password: 'Password123!',
      });
      const token = reg.body.data.token;

      // 1. Generate description
      const descRes = await request(app)
        .post('/api/ai/generate-description')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Build Authentication REST API',
          category: 'Work',
          priority: 'High',
        });
      assert.equal(descRes.status, 200);
      assert.ok(descRes.body.data.description.length > 20);
      assert.equal(descRes.body.data.provider, 'mock');

      // 2. Break down task into actionable steps
      const breakRes = await request(app)
        .post('/api/ai/breakdown-task')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Build Authentication REST API',
          category: 'Work',
          priority: 'High',
        });
      assert.equal(breakRes.status, 200);
      assert.ok(Array.isArray(breakRes.body.data.steps));
      assert.ok(breakRes.body.data.steps.length >= 4);

      // 3. Create task with AI-generated description and steps
      const createRes = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Build Authentication REST API',
          description: descRes.body.data.description,
          category: 'Work',
          priority: 'High',
          status: 'In Progress',
          deadline: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          subtasks: breakRes.body.data.steps,
        });
      assert.equal(createRes.status, 201);
      assert.equal(createRes.body.data.task.subtasks.length, breakRes.body.data.steps.length);

      // 4. Toggle subtask completion via PATCH
      const updatedSubtasks = createRes.body.data.task.subtasks.map((s, idx) =>
        idx === 0 ? { ...s, completed: true } : s
      );
      const patchRes = await request(app)
        .patch(`/api/tasks/${createRes.body.data.task._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ subtasks: updatedSubtasks });
      assert.equal(patchRes.status, 200);
      assert.equal(patchRes.body.data.task.subtasks[0].completed, true);

      // 5. Get AI dashboard suggestions (checks mock transparency + deadline/priority ranking)
      const sugRes = await request(app)
        .get('/api/ai/suggestions')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(sugRes.status, 200);
      assert.equal(sugRes.body.data.provider, 'mock');
      assert.equal(sugRes.body.data.isMock, true);
      assert.equal(sugRes.body.data.fallbackUsed, false);
      assert.ok(Array.isArray(sugRes.body.data.suggestions));
      assert.ok(sugRes.body.data.suggestions.length >= 1);
      assert.ok(Array.isArray(sugRes.body.data.recommendedTasks));
      assert.equal(sugRes.body.data.recommendedTasks[0].title, 'Build Authentication REST API');
      assert.ok(typeof sugRes.body.data.focusTip === 'string');
    });

    it('rejects unauthenticated and invalid AI requests cleanly', async () => {
      const unauth = await request(app).get('/api/ai/suggestions');
      assert.equal(unauth.status, 401);

      const reg = await request(app).post('/api/auth/register').send({
        name: 'AI Validator',
        email: 'aival@example.com',
        password: 'Password123!',
      });

      const badDesc = await request(app)
        .post('/api/ai/generate-description')
        .set('Authorization', `Bearer ${reg.body.data.token}`)
        .send({ title: 'A' });
      assert.equal(badDesc.status, 400);
      assert.equal(badDesc.body.error.code, 'VALIDATION_ERROR');
    });

    it('uses external AI when API key is configured and falls back to mock on 429/failure', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'External AI Tester',
        email: 'extai@example.com',
        password: 'Password123!',
      });
      const token = reg.body.data.token;

      const originalKey = env.aiApiKey;
      const originalProvider = env.aiProvider;
      const originalFetch = global.fetch;

      try {
        env.aiApiKey = 'test-secret-api-key';
        env.aiProvider = 'auto';

        // Simulate successful external LLM response
        global.fetch = async () => ({
          ok: true,
          status: 200,
          json: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    description: 'External LLM drafted objective and acceptance criteria.',
                  }),
                },
              },
            ],
          }),
        });

        const extRes = await request(app)
          .post('/api/ai/generate-description')
          .set('Authorization', `Bearer ${token}`)
          .send({ title: 'Deploy Production Cluster', category: 'Work', priority: 'High' });

        assert.equal(extRes.status, 200);
        assert.equal(extRes.body.data.provider, 'external');
        assert.equal(extRes.body.data.isMock, false);
        assert.equal(extRes.body.data.fallbackUsed, false);
        assert.equal(
          extRes.body.data.description,
          'External LLM drafted objective and acceptance criteria.'
        );

        // Simulate external 429 rate-limit failure -> graceful fallback to Mock AI
        global.fetch = async () => ({
          ok: false,
          status: 429,
        });

        const fallbackRes = await request(app)
          .post('/api/ai/breakdown-task')
          .set('Authorization', `Bearer ${token}`)
          .send({ title: 'Deploy Production Cluster', category: 'Work', priority: 'High' });

        assert.equal(fallbackRes.status, 200);
        assert.equal(fallbackRes.body.data.provider, 'mock');
        assert.equal(fallbackRes.body.data.isMock, true);
        assert.equal(fallbackRes.body.data.fallbackUsed, true);
        assert.match(fallbackRes.body.data.fallbackReason, /429/);
        assert.ok(fallbackRes.body.data.steps.length >= 4);
      } finally {
        env.aiApiKey = originalKey;
        env.aiProvider = originalProvider;
        global.fetch = originalFetch;
      }
    });
  });

  describe('Security Controls (CORS, Headers, JWT Tampering, Injection & Invalid IDs)', () => {
    it('allows configured CORS origin, blocks unknown origins, and sets security headers', async () => {
      const allowedRes = await request(app)
        .get('/api/health')
        .set('Origin', 'http://localhost:5173');
      assert.equal(allowedRes.status, 200);
      assert.equal(allowedRes.headers['access-control-allow-origin'], 'http://localhost:5173');
      assert.equal(allowedRes.headers['x-content-type-options'], 'nosniff');
      assert.equal(allowedRes.headers['x-powered-by'], undefined);

      const blockedRes = await request(app)
        .get('/api/health')
        .set('Origin', 'https://untrusted-site.example.com');
      assert.equal(blockedRes.headers['access-control-allow-origin'], undefined);
    });

    it('rejects tampered JWT tokens and NoSQL operator injection payloads', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Sec Tester',
        email: 'sec@example.com',
        password: 'Password123!',
      });
      const validToken = reg.body.data.token;

      // Tampered JWT
      const tamperedToken = `${validToken.slice(0, -4)}zzzz`;
      const tamperedRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${tamperedToken}`);
      assert.equal(tamperedRes.status, 401);
      assert.equal(tamperedRes.body.error.code, 'INVALID_TOKEN');

      // NoSQL operator injection in login body
      const injectionLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: { $ne: null }, password: { $ne: null } });
      assert.equal(injectionLogin.status, 400);
      assert.equal(injectionLogin.body.error.code, 'VALIDATION_ERROR');

      // NoSQL operator injection in task creation
      const injectionTask = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ title: { $gt: '' } });
      assert.equal(injectionTask.status, 400);
      assert.equal(injectionTask.body.error.code, 'VALIDATION_ERROR');

      // Invalid task ID across GET / PATCH / DELETE
      for (const method of ['get', 'patch', 'delete']) {
        const res = await request(app)
          [method]('/api/tasks/invalid-id-123')
          .set('Authorization', `Bearer ${validToken}`)
          .send(method === 'patch' ? { status: 'Completed' } : undefined);
        assert.equal(res.status, 400);
      }
    });
  });
});
