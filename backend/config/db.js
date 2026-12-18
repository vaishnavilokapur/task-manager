const mongoose = require('mongoose');

let memoryServer = null;

function isLocalMongoUri(uri) {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(uri);
}

async function connectDB(uri) {
  if (!uri) {
    throw new Error('MongoDB connection URI is required.');
  }

  mongoose.set('strictQuery', true);

  const isDev = process.env.NODE_ENV === 'development';

  try {
    const connection = await mongoose.connect(
      uri,
      isDev && isLocalMongoUri(uri) ? { serverSelectionTimeoutMS: 4000 } : {}
    );
    return connection;
  } catch (err) {
    if (isDev && isLocalMongoUri(uri)) {
      console.warn(
        `Local MongoDB at ${uri} is not reachable (${err.message}). Starting in-memory MongoDB for local development (data resets on restart; set a MongoDB Atlas URI in backend/.env for persistence).`
      );
      const { MongoMemoryServer } = require('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      const memoryUri = memoryServer.getUri();
      const connection = await mongoose.connect(memoryUri);
      return connection;
    }
    throw err;
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
