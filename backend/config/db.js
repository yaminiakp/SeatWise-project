const mongoose = require('mongoose');

let memoryServer = null;
let usingMemoryFallback = false;

/**
 * Connect to MongoDB using MONGODB_URI.
 * If USE_IN_MEMORY_DB=true, or if AUTO_MEMORY_FALLBACK=true in development
 * and MongoDB is unreachable, falls back to MongoMemoryServer.
 */
async function connectDB() {
  const useMemory = process.env.USE_IN_MEMORY_DB === 'true';
  const autoFallback = process.env.AUTO_MEMORY_FALLBACK === 'true';
  let uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/seatwise';

  mongoose.set('strictQuery', true);

  if (useMemory) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    usingMemoryFallback = true;
    console.log('Using MongoMemoryServer for isolated database execution');
    const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  }

  // Ensure a clean 'seatwise' database name if URI omits a path (e.g. Atlas cluster root URI)
  const connectOptions = { serverSelectionTimeoutMS: 8000 };
  try {
    const parsed = new URL(uri);
    if (!parsed.pathname || parsed.pathname === '/') {
      connectOptions.dbName = 'seatwise';
    }
  } catch {
    // Let mongoose handle malformed URI errors directly
  }

  try {
    const conn = await mongoose.connect(uri, connectOptions);
    usingMemoryFallback = false;
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (err) {
    if (!autoFallback) throw err;
    console.warn(
      `MongoDB at ${uri} is unreachable (${err.message}). Starting MongoMemoryServer fallback...`
    );
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    usingMemoryFallback = true;
    const conn = await mongoose.connect(memUri, { serverSelectionTimeoutMS: 5000 });
    console.log(`MongoDB (in-memory) connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  }
}

function isUsingMemoryFallback() {
  return usingMemoryFallback;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB, isUsingMemoryFallback };
