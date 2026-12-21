const pino = require('pino');

// Fields that must never appear in the logs (secrets and personal data).
const REDACT_PATHS = [
    'req.headers["x-api-key"]',
    'req.headers.authorization',
    'req.headers.cookie',
    'apiKey',
    'password',
    '*.password',
    'email',
    '*.email',
    'customerName',
    '*.customerName',
    'MONGO_URI',
    '*.MONGO_URI'
];

function defaultLevel() {
    if (process.env.LOG_LEVEL) return process.env.LOG_LEVEL;
    return process.env.NODE_ENV === 'test' ? 'silent' : 'info';
}

// Structured JSON logger. A custom destination can be passed (used by tests).
// If LOG_FILE is set (docker compose), the same redacted JSON lines are also
// appended to that file, which Grafana Alloy ships to Loki. stdout is kept.
function createLogger(destination) {
    const options = {
        level: defaultLevel(),
        base: { service: '235-order-management' },
        timestamp: pino.stdTimeFunctions.isoTime,
        formatters: {
            level: (label) => ({ level: label })
        },
        redact: { paths: REDACT_PATHS, censor: '[REDACTED]' }
    };

    if (destination) return pino(options, destination);

    if (process.env.LOG_FILE && options.level !== 'silent') {
        return pino(options, pino.multistream([
            { level: options.level, stream: process.stdout },
            { level: options.level, stream: pino.destination({ dest: process.env.LOG_FILE, mkdir: true, sync: true }) }
        ]));
    }

    return pino(options);
}

const logger = createLogger();

module.exports = logger;
module.exports.createLogger = createLogger;
module.exports.REDACT_PATHS = REDACT_PATHS;
