// Runs before every test file: test mode, quiet logs, a test-only API key.
process.env.NODE_ENV = 'test';
process.env.API_KEY = 'test-api-key-not-a-real-secret';
if (!process.env.LOG_LEVEL) process.env.LOG_LEVEL = 'silent';
