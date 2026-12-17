const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const isTest = NODE_ENV === 'test';

const env = {
  nodeEnv: NODE_ENV,
  isProduction: NODE_ENV === 'production',
  isTest,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || (isTest ? 'test-only-jwt-secret-key-at-least-32-chars' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  aiProvider: process.env.AI_PROVIDER || 'auto',
  aiApiKey: process.env.AI_API_KEY || '',
  aiModel: process.env.AI_MODEL || 'gpt-4o-mini',
  aiBaseUrl: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
};

function validateEnv() {
  if (!env.isTest && !env.mongodbUri) {
    throw new Error('Missing required environment variable: MONGODB_URI');
  }
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    throw new Error('Missing or weak environment variable: JWT_SECRET (minimum 16 characters)');
  }
}

module.exports = { env, validateEnv };

