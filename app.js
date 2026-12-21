const express = require('express');
const cors = require('cors');
const promClient = require('prom-client');
const pinoHttp = require('pino-http');
const defaultLogger = require('./logger');
const orderRoutes = require('./routes/orderRoutes');

// Builds the Express application. server.js starts it; the tests import it
// directly so they can send requests without opening a network port.
function createApp({ logger = defaultLogger } = {}) {
    const app = express();

    // Prometheus Monitoring
    const register = new promClient.Registry();

    promClient.collectDefaultMetrics({ register });

    const httpRequests = new promClient.Counter({
        name: 'http_requests_total',
        help: 'Total HTTP requests',
        labelNames: ['method', 'status_code'],
        registers: [register]
    });

    const httpDuration = new promClient.Histogram({
        name: 'http_request_duration_seconds',
        help: 'HTTP request duration in seconds',
        labelNames: ['method', 'status_code'],
        registers: [register]
    });

    // Monitoring Middleware
    app.use((req, res, next) => {
        const end = httpDuration.startTimer();

        res.on('finish', () => {
            const labels = {
                method: req.method,
                status_code: String(res.statusCode)
            };

            httpRequests.inc(labels);
            end(labels);
        });

        next();
    });

    // Structured HTTP request logging (JSON). Only safe fields are logged:
    // no headers, no request body, no query string.
    app.use(pinoHttp({
        logger,
        autoLogging: {
            ignore: (req) => req.url === '/metrics'
        },
        customLogLevel: (req, res, err) => {
            if (err || res.statusCode >= 500) return 'error';
            if (res.statusCode >= 400) return 'warn';
            return 'info';
        },
        customSuccessMessage: (req, res) =>
            `${req.method} ${(req.originalUrl || req.url).split("?")[0]} ${res.statusCode}`,
        customErrorMessage: (req, res) =>
            `${req.method} ${(req.originalUrl || req.url).split("?")[0]} ${res.statusCode}`,
        customAttributeKeys: { responseTime: 'responseTimeMs' },
        serializers: {
            req: (req) => ({
                id: req.id,
                method: req.method,
                url: req.url.split('?')[0]
            }),
            res: (res) => ({ statusCode: res.statusCode })
        }
    }));

    app.use(cors());
    app.use(express.json());
    app.use('/api/orders', orderRoutes);

    app.get('/', (req, res) => {
        res.json({
            message: '235 Order Management API',
            status: 'Running',
            version: '1.0.0'
        });
    });

    app.get('/health', (req, res) => {
        res.status(200).json({
            status: 'OK',
            uptime: process.uptime()
        });
    });

    // Prometheus Metrics Endpoint
    app.get('/metrics', async (req, res) => {
        if (!process.env.API_KEY ||
            req.headers['x-api-key'] !== process.env.API_KEY) {
            req.log.warn({ event: 'auth_failed', path: '/metrics' },
                'Rejected request with missing or invalid API key');
            return res.status(401).json({
                message: 'Unauthorized access'
            });
        }

        res.set('Content-Type', register.contentType);
        res.end(await register.metrics());
    });

    return app;
}

module.exports = createApp;
