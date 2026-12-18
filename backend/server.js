const createApp = require('./app');
const { env, validateEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');

async function startServer() {
  validateEnv();
  await connectDB(env.mongodbUri);
  console.log('Connected to MongoDB');

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Server running in ${env.nodeEnv} mode on port ${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});

