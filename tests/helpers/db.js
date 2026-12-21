const os = require('os');
const mongoose = require('mongoose');

// Tests always use a separate database whose name ends in "-test".
// - MONGO_URI_TEST set (CI): connect to that server, but force the test database name.
// - Otherwise: start a throw-away in-memory MongoDB (mongodb-memory-server).
//   Its version is pinned to 7.0 in package.json ("config.mongodbMemoryServer"),
//   the same major version as CI and docker-compose (mongo:7).
// The production MONGO_URI is never read here.
const TEST_DB = process.env.MONGO_TEST_DB || '235-order-management-test';
let memoryServer;

async function connect() {
    if (!/-test$/.test(TEST_DB)) {
        throw new Error(`Refusing to run tests: database "${TEST_DB}" must end with "-test"`);
    }

    let uri = process.env.MONGO_URI_TEST;
    if (!uri) {
        const { MongoMemoryServer } = require('mongodb-memory-server');
        memoryServer = await MongoMemoryServer.create();
        uri = memoryServer.getUri();
    }

    // runtimeAdapters: MongoDB driver 7.9 loads Node's "os" module with a dynamic
    // import(). Jest blocks dynamic imports (without --experimental-vm-modules),
    // the driver silently falls back to empty client metadata ({}), and the server
    // rejects the handshake with "Missing required sub-document 'driver'".
    // Passing the module directly avoids the dynamic import. Only used in tests.
    await mongoose.connect(uri, {
        dbName: TEST_DB,
        serverSelectionTimeoutMS: 10000,
        runtimeAdapters: { os }
    });

    if (!/-test$/.test(mongoose.connection.name)) {
        await mongoose.disconnect();
        throw new Error('Connected to a non-test database, aborting');
    }
}

function isConnected() {
    return mongoose.connection.readyState === 1 && mongoose.connection.db;
}

async function clear() {
    if (!isConnected()) return;
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
}

async function close() {
    if (isConnected()) {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
    if (memoryServer) await memoryServer.stop();
}

async function serverVersion() {
    const info = await mongoose.connection.db.admin().serverInfo();
    return info.version;
}

module.exports = { connect, clear, close, serverVersion, TEST_DB };
