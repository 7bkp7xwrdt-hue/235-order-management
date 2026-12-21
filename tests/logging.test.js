const { Writable } = require('stream');
const request = require('supertest');
const createApp = require('../app');
const { createLogger } = require('../logger');

// Collects every JSON log line written by the app.
function captureLogs() {
    const lines = [];
    const stream = new Writable({
        write(chunk, _enc, cb) { lines.push(...chunk.toString().trim().split('\n')); cb(); }
    });
    return { lines, stream };
}

describe('Structured JSON logging', () => {
    const prev = process.env.LOG_LEVEL;
    beforeAll(() => { process.env.LOG_LEVEL = 'info'; });
    afterAll(() => { process.env.LOG_LEVEL = prev; });

    test('logs each HTTP request as JSON with method, status and response time', async () => {
        const { lines, stream } = captureLogs();
        const app = createApp({ logger: createLogger(stream) });
        await request(app).get('/health');

        const entry = lines.map((l) => JSON.parse(l)).find((e) => e.req && e.req.url === '/health');
        expect(entry).toBeDefined();
        expect(entry.level).toBe('info');
        expect(entry.req.method).toBe('GET');
        expect(entry.res.statusCode).toBe(200);
        expect(typeof entry.responseTimeMs).toBe('number');
        expect(entry.service).toBe('235-order-management');
        expect(entry.time).toBeDefined();
    });

    test('logs rejected requests as warnings and never writes keys or personal data', async () => {
        const { lines, stream } = captureLogs();
        const app = createApp({ logger: createLogger(stream) });
        const secretKey = 'super-secret-key-123';
        await request(app)
            .post('/api/orders?token=abc')
            .set('x-api-key', secretKey)
            .set('Authorization', 'Bearer hidden-token')
            .send({ customerName: 'Private Person', email: 'private@example.com', quantity: 100 });

        const text = lines.join('\n');
        const entries = lines.map((l) => JSON.parse(l));
        expect(entries.some((e) => e.level === 'warn' && e.event === 'auth_failed')).toBe(true);
        expect(entries.some((e) => e.level === 'warn' && e.res && e.res.statusCode === 401)).toBe(true);
        expect(entries.some((e) => e.msg === 'POST /api/orders 401')).toBe(true);
        for (const secret of [secretKey, 'hidden-token', 'Private Person', 'private@example.com', 'token=abc']) {
            expect(text).not.toContain(secret);
        }
    });

    test('also writes redacted JSON lines to LOG_FILE when it is set (for Loki/Alloy)', () => {
        const fs = require('fs');
        const os = require('os');
        const path = require('path');
        const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), '235-log-')), 'app.log');
        const prevFile = process.env.LOG_FILE;
        process.env.LOG_FILE = file;
        try {
            const logger = createLogger();
            logger.warn({ event: 'auth_failed', apiKey: 'should-not-appear' }, 'file test');
            const entry = JSON.parse(fs.readFileSync(file, 'utf8').trim().split('\n').pop());
            expect(entry.level).toBe('warn');
            expect(entry.event).toBe('auth_failed');
            expect(entry.apiKey).toBe('[REDACTED]');
            expect(fs.readFileSync(file, 'utf8')).not.toContain('should-not-appear');
        } finally {
            if (prevFile === undefined) delete process.env.LOG_FILE; else process.env.LOG_FILE = prevFile;
            fs.rmSync(path.dirname(file), { recursive: true, force: true });
        }
    });

    test('redacts sensitive fields if they are ever passed to the logger', () => {
        const { lines, stream } = captureLogs();
        const logger = createLogger(stream);
        logger.info({ apiKey: 'k1', email: 'a@b.com', order: { customerName: 'X Y', email: 'c@d.com' } }, 'test');
        const entry = JSON.parse(lines[0]);
        expect(entry.apiKey).toBe('[REDACTED]');
        expect(entry.email).toBe('[REDACTED]');
        expect(entry.order.customerName).toBe('[REDACTED]');
        expect(entry.order.email).toBe('[REDACTED]');
    });
});
